"""User authentication and AuditLog database models."""

from werkzeug.security import check_password_hash, generate_password_hash
from app.extensions import db
from app.models.airport import utc_now


class User(db.Model):
    """Represents an authenticated user (admin operator or passenger)."""

    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(60), unique=True, nullable=False, index=True)
    email = db.Column(db.String(120), unique=True, nullable=False, index=True)
    full_name = db.Column(db.String(100), nullable=False)
    mobile_number = db.Column(db.String(30), nullable=True)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(20), default="passenger", nullable=False)  # admin, passenger
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    terms_accepted = db.Column(db.Boolean, default=True, nullable=False)
    email_verified = db.Column(db.Boolean, default=False, nullable=False)
    verified_at = db.Column(db.DateTime(timezone=True), nullable=True)
    verification_otp_hash = db.Column(db.String(255), nullable=True)
    verification_expires_at = db.Column(db.DateTime(timezone=True), nullable=True)
    reset_otp_hash = db.Column(db.String(255), nullable=True)
    reset_expires_at = db.Column(db.DateTime(timezone=True), nullable=True)
    token_version = db.Column(db.Integer, default=1, nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=utc_now, nullable=False)

    def set_password(self, raw_password: str) -> None:
        self.password_hash = generate_password_hash(raw_password)

    def check_password(self, raw_password: str) -> bool:
        return check_password_hash(self.password_hash, raw_password)

    def set_verification_otp(self, otp: str, expires_at) -> None:
        self.verification_otp_hash = generate_password_hash(otp)
        self.verification_expires_at = expires_at

    def check_verification_otp(self, otp: str) -> bool:
        if not self.verification_otp_hash:
            return False
        return check_password_hash(self.verification_otp_hash, otp)

    def set_reset_otp(self, otp: str, expires_at) -> None:
        self.reset_otp_hash = generate_password_hash(otp)
        self.reset_expires_at = expires_at

    def check_reset_otp(self, otp: str) -> bool:
        if not self.reset_otp_hash:
            return False
        return check_password_hash(self.reset_otp_hash, otp)

    def to_dict(self):
        return {
            "id": self.id,
            "username": self.username,
            "email": self.email,
            "full_name": self.full_name,
            "mobile_number": self.mobile_number,
            "role": self.role,
            "is_active": self.is_active,
            "terms_accepted": self.terms_accepted,
            "email_verified": self.email_verified,
            "verified_at": self.verified_at.isoformat() if self.verified_at else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class AuditLog(db.Model):
    """Records system and operator actions for accountability."""

    __tablename__ = "audit_logs"

    id = db.Column(db.Integer, primary_key=True)
    actor = db.Column(db.String(80), nullable=False)
    action = db.Column(db.String(100), nullable=False)
    resource_type = db.Column(db.String(50), nullable=False)
    resource_id = db.Column(db.String(50), nullable=True)
    details = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=utc_now, nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "actor": self.actor,
            "action": self.action,
            "resource_type": self.resource_type,
            "resource_id": self.resource_id,
            "details": self.details,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
