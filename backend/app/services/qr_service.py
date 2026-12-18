"""QR code generation service using qrcode + Pillow (strictly labelled DEMO ONLY)."""

import base64
from io import BytesIO
from flask import current_app
from itsdangerous import URLSafeTimedSerializer
import qrcode
from app.extensions import db
from app.models import Booking, QrCheckinRecord
from app.utils.auth_helpers import record_audit

DISCLAIMER = "DEMO CHECK-IN REFERENCE — NOT AN OFFICIAL AIRLINE BOARDING PASS"


def _qr_serializer() -> URLSafeTimedSerializer:
    return URLSafeTimedSerializer(current_app.config["SECRET_KEY"], salt="aeronexus-qr")


def generate_qr_checkin(pnr: str, actor: str = "PASSENGER") -> dict:
    """Create a signed QR check-in token, persist QrCheckinRecord, and render PNG base64."""
    booking = Booking.query.filter_by(pnr=pnr.strip().upper()).first()
    if not booking:
        raise ValueError(f"Booking PNR {pnr} not found.")

    flight_num = booking.flight.flight_number if booking.flight else "UNKNOWN"
    token = _qr_serializer().dumps(
        {
            "pnr": booking.pnr,
            "flight_number": flight_num,
            "demo_only": True,
        }
    )
    checkin_url = f"/qr-checkin?pnr={booking.pnr}&token={token}"

    record = QrCheckinRecord(
        pnr=booking.pnr,
        flight_number=flight_num,
        qr_token=token,
        checkin_url=checkin_url,
        disclaimer=DISCLAIMER,
        is_demo_only=True,
    )
    db.session.add(record)
    record_audit(
        actor=actor,
        action="GENERATE_DEMO_QR",
        resource_type="QrCheckinRecord",
        resource_id=booking.pnr,
        details=f"Generated demo QR reference for {booking.pnr} ({flight_num}).",
    )
    db.session.commit()

    payload_text = (
        f"AERONEXUS DEMO CHECK-IN\nPNR:{booking.pnr}\nFLT:{flight_num}\n"
        f"TOKEN:{token[:28]}...\nNOT AN OFFICIAL BOARDING PASS"
    )
    qr = qrcode.QRCode(version=2, box_size=8, border=2)
    qr.add_data(payload_text)
    qr.make(fit=True)
    img = qr.make_image(fill_color="#061326", back_color="#ffffff")
    buf = BytesIO()
    img.save(buf, format="PNG")
    data_url = f"data:image/png;base64,{base64.b64encode(buf.getvalue()).decode('ascii')}"

    return {
        "record": record.to_dict(),
        "qr_image_data_url": data_url,
        "booking": booking.to_dict(include_contact=False),
        "flight": booking.flight.to_dict() if booking.flight else None,
    }
