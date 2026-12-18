"""Token generation, verification, password strength, and audit logging helpers."""

from functools import wraps
import re
from flask import current_app, g, jsonify, request
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer
from app.extensions import db
from app.models import AuditLog, User

SHORT_SESSION_SECONDS = 43200  # 12 hours
REMEMBER_SESSION_SECONDS = 2592000  # 30 days


def _get_serializer(salt: str = "aeronexus-auth") -> URLSafeTimedSerializer:
    return URLSafeTimedSerializer(current_app.config["SECRET_KEY"], salt=salt)


def generate_auth_token(user: User, remember_me: bool = False) -> str:
    """Create a signed token encoding user id, role, token_version, and session mode."""
    return _get_serializer("aeronexus-auth").dumps(
        {
            "user_id": user.id,
            "role": user.role,
            "tv": user.token_version,
            "remember": bool(remember_me),
        }
    )


def verify_auth_token(token: str) -> dict | None:
    """Verify signed token, enforcing matching remember-me lifetime."""
    serializer = _get_serializer("aeronexus-auth")
    try:
        payload = serializer.loads(token, max_age=REMEMBER_SESSION_SECONDS)
    except (BadSignature, SignatureExpired):
        return None

    max_allowed = (
        REMEMBER_SESSION_SECONDS if payload.get("remember") else SHORT_SESSION_SECONDS
    )
    try:
        return serializer.loads(token, max_age=max_allowed)
    except (BadSignature, SignatureExpired):
        return None


def generate_email_action_token(user_id: int, email: str, purpose: str) -> str:
    """Create a short-lived signed token for email verification or password reset links."""
    return _get_serializer(f"aeronexus-{purpose}").dumps(
        {"user_id": user_id, "email": email, "purpose": purpose}
    )


def verify_email_action_token(
    token: str, purpose: str, max_age_seconds: int = 1800
) -> dict | None:
    """Verify a short-lived email action token (default 30 minutes)."""
    try:
        payload = _get_serializer(f"aeronexus-{purpose}").loads(
            token, max_age=max_age_seconds
        )
        if payload.get("purpose") != purpose:
            return None
        return payload
    except (BadSignature, SignatureExpired):
        return None


def validate_password_strength(password: str) -> str | None:
    """Only verify a non-empty password is provided (no character complexity conditions)."""
    if not password:
        return "Password is required."
    return None


def get_current_user() -> User | None:
    """Resolve active user from Authorization: Bearer <token> header and check token_version."""
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        return None
    token = auth_header.split(" ", 1)[1].strip()
    payload = verify_auth_token(token)
    if not payload:
        return None
    user = db.session.get(User, payload.get("user_id"))
    if not user or not user.is_active:
        return None
    if payload.get("tv", 1) != user.token_version:
        return None
    return user


def require_auth(required_role: str | None = None):
    """Decorator to protect endpoints with optional role check."""

    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            user = get_current_user()
            if not user:
                return jsonify({"error": "Authentication required"}), 401
            if required_role and user.role != required_role:
                return jsonify({"error": f"{required_role} privileges required"}), 403
            g.current_user = user
            return fn(*args, **kwargs)

        return wrapper

    return decorator


def record_audit(
    actor: str,
    action: str,
    resource_type: str,
    resource_id: str | None = None,
    details: str | None = None,
) -> None:
    """Append an audit log entry inside the current database transaction."""
    db.session.add(
        AuditLog(
            actor=actor,
            action=action,
            resource_type=resource_type,
            resource_id=str(resource_id) if resource_id is not None else None,
            details=details,
        )
    )
