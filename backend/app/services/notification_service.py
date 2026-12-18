"""Notification dispatcher supporting In-App, optional SMTP Email, and optional WhatsApp Cloud API."""

from email.message import EmailMessage
import smtplib
import requests
from flask import current_app
from app.extensions import db
from app.models import Booking, Notification
from app.utils.auth_helpers import record_audit


def seed_initial_notifications() -> None:
    """Seed starter in-app demo notifications if the table is empty."""
    if Notification.query.first() is not None:
        return

    samples = [
        Notification(
            pnr="AX1024",
            flight_number="6E-402",
            title="Flight 6E-402 Delayed (105 min)",
            message="HYD -> BOM delayed due to inbound congestion. Connection AI-191 flagged for priority support.",
            channel="in_app",
            delivery_status="delivered_in_app",
            delivery_detail="Delivered to in-app demo notification center.",
            is_demo_mode=True,
        ),
        Notification(
            pnr="AX2048",
            flight_number="AI-518",
            title="Flight AI-518 Cancelled — Rebooking Available",
            message="HYD -> VTZ cancelled for hydraulic inspection. Alternative flight 6E-905 available.",
            channel="in_app",
            delivery_status="delivered_in_app",
            delivery_detail="Delivered to in-app demo notification center.",
            is_demo_mode=True,
        ),
        Notification(
            pnr="AX3072",
            flight_number="IX-284",
            title="Flight IX-284 Diverted to HYD",
            message="Coastal crosswind alert at VTZ forced diversion to HYD. Ground support coordinating transfer.",
            channel="in_app",
            delivery_status="delivered_in_app",
            delivery_detail="Delivered to in-app demo notification center.",
            is_demo_mode=True,
        ),
    ]
    db.session.add_all(samples)
    db.session.commit()


def dispatch_notification(
    title: str,
    message: str,
    channel: str = "in_app",
    pnr: str | None = None,
    flight_number: str | None = None,
    recipient_override: str | None = None,
    actor: str = "SYSTEM",
) -> Notification:
    """Send or honestly log a notification without fabricating external delivery."""
    channel = (channel or "in_app").strip().lower()
    if channel not in {"in_app", "email", "whatsapp"}:
        channel = "in_app"

    delivery_status = "delivered_in_app"
    delivery_detail = "Delivered to in-app demo notification center."
    is_demo = True

    booking = Booking.query.filter_by(pnr=pnr.upper()).first() if pnr else None
    pax = booking.passenger if booking else None

    if channel == "email":
        smtp_host = current_app.config.get("SMTP_HOST")
        smtp_user = current_app.config.get("SMTP_USER")
        smtp_pass = current_app.config.get("SMTP_PASSWORD")
        smtp_port = current_app.config.get("SMTP_PORT", 587)
        target_email = recipient_override or (pax.email if pax else "")

        if not (smtp_host and smtp_user and smtp_pass and target_email) or current_app.config.get("TESTING"):
            delivery_status = "demo_not_sent"
            delivery_detail = (
                "DEMO MODE: SMTP email credentials not configured; email was NOT sent externally."
            )
        else:
            try:
                msg = EmailMessage()
                msg["Subject"] = f"[AeroNexus] {title}"
                msg["From"] = smtp_user
                msg["To"] = target_email
                msg.set_content(message)
                with smtplib.SMTP(smtp_host, smtp_port, timeout=8) as server:
                    server.starttls()
                    server.login(smtp_user, smtp_pass)
                    server.send_message(msg)
                delivery_status = "sent_external"
                delivery_detail = f"Email sent via SMTP ({smtp_host})."
                is_demo = False
            except Exception as exc:
                delivery_status = "failed"
                delivery_detail = f"SMTP delivery failed: {type(exc).__name__}"

    elif channel == "whatsapp":
        wa_token = current_app.config.get("WHATSAPP_TOKEN")
        wa_phone_id = current_app.config.get("WHATSAPP_PHONE_NUMBER_ID")
        target_phone = recipient_override or (pax.phone if pax else "")

        if not (wa_token and wa_phone_id and target_phone) or current_app.config.get("TESTING"):
            delivery_status = "demo_not_sent"
            delivery_detail = (
                "DEMO MODE: WhatsApp Business Cloud API credentials not configured; "
                "WhatsApp message was NOT sent."
            )
        else:
            try:
                resp = requests.post(
                    f"https://graph.facebook.com/v20.0/{wa_phone_id}/messages",
                    headers={
                        "Authorization": f"Bearer {wa_token}",
                        "Content-Type": "application/json",
                    },
                    json={
                        "messaging_product": "whatsapp",
                        "to": target_phone.replace("-", "").replace(" ", ""),
                        "type": "text",
                        "text": {"body": f"{title}\n{message}"},
                    },
                    timeout=8,
                )
                resp.raise_for_status()
                delivery_status = "sent_external"
                delivery_detail = "Delivered via WhatsApp Business Cloud API."
                is_demo = False
            except Exception as exc:
                delivery_status = "failed"
                delivery_detail = f"WhatsApp API error: {type(exc).__name__}"

    record = Notification(
        pnr=pnr.upper() if pnr else None,
        flight_number=flight_number.upper() if flight_number else None,
        title=title.strip(),
        message=message.strip(),
        channel=channel,
        delivery_status=delivery_status,
        delivery_detail=delivery_detail,
        is_demo_mode=is_demo,
    )
    db.session.add(record)
    record_audit(
        actor=actor,
        action="DISPATCH_NOTIFICATION",
        resource_type="Notification",
        resource_id=pnr or flight_number or channel,
        details=f"Channel={channel}, status={delivery_status}.",
    )
    db.session.commit()
    return record
