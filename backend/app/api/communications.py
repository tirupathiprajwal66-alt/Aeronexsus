"""REST endpoints for Priority 8 (Notifications, QR Check-in) and Priority 9 (CSV/PDF Reports)."""

from flask import Blueprint, Response, jsonify, request
from app.extensions import limiter
from app.models import Notification, QrCheckinRecord
from app.services.notification_service import dispatch_notification
from app.services.qr_service import generate_qr_checkin
from app.services.report_service import (
    build_operational_report_data,
    export_report_csv,
    export_report_pdf,
)
from app.utils.auth_helpers import get_current_user

communications_bp = Blueprint("communications", __name__, url_prefix="/api")


@communications_bp.route("/notifications", methods=["GET"])
def list_notifications():
    """Return notification history persisted in the database."""
    pnr = request.args.get("pnr", "").strip().upper()
    query = Notification.query
    if pnr:
        query = query.filter(Notification.pnr == pnr)
    records = query.order_by(Notification.created_at.desc(), Notification.id.desc()).limit(50).all()
    return jsonify({"count": len(records), "notifications": [n.to_dict() for n in records]})


@communications_bp.route("/notifications", methods=["POST"])
@limiter.limit("20 per minute")
def create_notification():
    """Dispatch an in-app, email, or WhatsApp notification with honest status reporting."""
    data = request.get_json(silent=True) or {}
    title = (data.get("title") or "").strip()
    message = (data.get("message") or "").strip()
    channel = (data.get("channel") or "in_app").strip().lower()
    pnr = (data.get("pnr") or "").strip().upper() or None
    flight_number = (data.get("flight_number") or "").strip().upper() or None
    recipient = (data.get("recipient") or "").strip() or None

    if not title or not message:
        return jsonify({"error": "Title and message are required."}), 400

    user = get_current_user()
    actor = user.username if user else "DEMO_OPERATOR"
    record = dispatch_notification(
        title=title,
        message=message,
        channel=channel,
        pnr=pnr,
        flight_number=flight_number,
        recipient_override=recipient,
        actor=actor,
    )
    return jsonify({"notification": record.to_dict()}), 201


@communications_bp.route("/qr-checkin/generate", methods=["POST"])
@limiter.limit("20 per minute")
def generate_qr():
    """Generate a real scannable PNG QR code for an authorized demo booking."""
    data = request.get_json(silent=True) or {}
    pnr = (data.get("pnr") or "").strip().upper()
    if not pnr:
        return jsonify({"error": "PNR code is required."}), 400

    user = get_current_user()
    actor = user.username if user else f"PASSENGER:{pnr}"
    try:
        payload = generate_qr_checkin(pnr=pnr, actor=actor)
        return jsonify(payload), 201
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 404


@communications_bp.route("/qr-checkin/history", methods=["GET"])
def qr_history():
    """Return recent demo QR check-in generation records."""
    records = QrCheckinRecord.query.order_by(QrCheckinRecord.created_at.desc()).limit(25).all()
    return jsonify({"count": len(records), "records": [r.to_dict() for r in records]})


@communications_bp.route("/reports/overview", methods=["GET"])
def reports_overview():
    """Return complete Priority 9 dashboard & reporting summary."""
    return jsonify(build_operational_report_data())


@communications_bp.route("/reports/export/csv", methods=["GET"])
def download_csv():
    """Download operational metrics + audit log as a CSV file."""
    csv_text = export_report_csv()
    return Response(
        csv_text,
        mimetype="text/csv",
        headers={"Content-Disposition": "attachment; filename=aeronexus_operational_report.csv"},
    )


@communications_bp.route("/reports/export/pdf", methods=["GET"])
def download_pdf():
    """Download operational metrics + flight snapshot as a PDF file."""
    pdf_bytes = export_report_pdf()
    return Response(
        pdf_bytes,
        mimetype="application/pdf",
        headers={"Content-Disposition": "attachment; filename=aeronexus_operational_report.pdf"},
    )
