"""Notification and QRCheckinRecord database models."""

from app.extensions import db
from app.models.airport import utc_now


class Notification(db.Model):
    """Stores passenger & operational notifications with honest delivery statuses."""

    __tablename__ = "notifications"

    id = db.Column(db.Integer, primary_key=True)
    pnr = db.Column(db.String(10), nullable=True, index=True)
    flight_number = db.Column(db.String(16), nullable=True, index=True)
    title = db.Column(db.String(160), nullable=False)
    message = db.Column(db.Text, nullable=False)
    channel = db.Column(
        db.String(30), default="in_app", nullable=False
    )  # in_app, email, whatsapp
    delivery_status = db.Column(
        db.String(40), default="delivered_in_app", nullable=False
    )  # delivered_in_app, sent_external, demo_not_sent, failed
    delivery_detail = db.Column(db.String(255), nullable=True)
    is_demo_mode = db.Column(db.Boolean, default=True, nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=utc_now, nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "pnr": self.pnr,
            "flight_number": self.flight_number,
            "title": self.title,
            "message": self.message,
            "channel": self.channel,
            "delivery_status": self.delivery_status,
            "delivery_detail": self.delivery_detail,
            "is_demo_mode": self.is_demo_mode,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class QrCheckinRecord(db.Model):
    """Stores authorized demo QR check-in links and tokens."""

    __tablename__ = "qr_checkin_records"

    id = db.Column(db.Integer, primary_key=True)
    pnr = db.Column(db.String(10), nullable=False, index=True)
    flight_number = db.Column(db.String(16), nullable=False)
    qr_token = db.Column(db.String(255), unique=True, nullable=False, index=True)
    checkin_url = db.Column(db.String(255), nullable=False)
    disclaimer = db.Column(
        db.String(255),
        default="DEMO CHECK-IN REFERENCE — NOT AN OFFICIAL AIRLINE BOARDING PASS",
        nullable=False,
    )
    is_demo_only = db.Column(db.Boolean, default=True, nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=utc_now, nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "pnr": self.pnr,
            "flight_number": self.flight_number,
            "qr_token": self.qr_token,
            "checkin_url": self.checkin_url,
            "disclaimer": self.disclaimer,
            "is_demo_only": self.is_demo_only,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
