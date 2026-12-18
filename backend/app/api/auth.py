"""Authentication, email verification, password reset, and user profile REST APIs."""

from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
import re
import secrets
import smtplib
from flask import Blueprint, current_app, g, jsonify, request
from app.extensions import db, limiter
from app.models import User
from app.utils.auth_helpers import (
    REMEMBER_SESSION_SECONDS,
    SHORT_SESSION_SECONDS,
    generate_auth_token,
    generate_email_action_token,
    get_current_user,
    record_audit,
    require_auth,
    validate_password_strength,
    verify_email_action_token,
)

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")

EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
MOBILE_PATTERN = re.compile(r"^\+?[0-9\-\s]{7,20}$")


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _ensure_aware(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def _generate_unique_username(email: str, requested_username: str = "") -> str:
    base = re.sub(r"[^a-z0-9._-]", "", (requested_username or email.split("@")[0]).lower())
    if len(base) < 3:
        base = f"user{secrets.randbelow(9000) + 1000}"
    candidate = base[:50]
    suffix = 1
    while User.query.filter_by(username=candidate).first() is not None:
        candidate = f"{base[:44]}{suffix}"
        suffix += 1
    return candidate


def _send_auth_email(to_email: str, subject: str, body: str) -> tuple[bool, str]:
    """Send real email via SMTP if configured; otherwise report DEMO mode honestly."""
    smtp_host = current_app.config.get("SMTP_HOST")
    smtp_user = current_app.config.get("SMTP_USER")
    smtp_pass = current_app.config.get("SMTP_PASSWORD")
    smtp_port = current_app.config.get("SMTP_PORT", 587)

    if not (smtp_host and smtp_user and smtp_pass) or current_app.config.get("TESTING"):
        return (
            False,
            "DEMO MODE: Email service is not configured; use the demo verification code shown on screen.",
        )

    try:
        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = smtp_user
        msg["To"] = to_email
        msg.set_content(body)
        with smtplib.SMTP(smtp_host, smtp_port, timeout=8) as server:
            server.starttls()
            server.login(smtp_user, smtp_pass)
            server.send_message(msg)
        return True, f"Verification email sent to {to_email}."
    except Exception as exc:
        return False, f"Email delivery failed ({type(exc).__name__}); using demo fallback."


def _issue_verification_payload(user: User) -> dict:
    """Create a 6-digit OTP + signed link and dispatch email or return clear demo details."""
    otp = f"{secrets.randbelow(900000) + 100000}"
    expires_at = _utc_now() + timedelta(minutes=30)
    user.set_verification_otp(otp, expires_at)

    verify_token = generate_email_action_token(user.id, user.email, "verify-email")
    verify_link = f"/verify-email?token={verify_token}&email={user.email}"

    sent_live, detail = _send_auth_email(
        to_email=user.email,
        subject="[AeroNexus] Verify Your Email Address",
        body=(
            f"Hello {user.full_name},\n\n"
            f"Your AeroNexus verification OTP is: {otp} (valid for 30 minutes).\n"
            f"Verification link: {verify_link}\n"
        ),
    )

    payload = {
        "email_sent": sent_live,
        "verification_mode": "LIVE_SMTP" if sent_live else "DEMO_VERIFICATION",
        "message": detail,
    }
    if not sent_live:
        payload["demo_otp"] = otp
        payload["demo_verification_link"] = verify_link
    return payload


@auth_bp.route("/register", methods=["POST"])
@limiter.limit("10 per minute")
def register():
    """Register a new passenger account with strong password, terms, and email verification."""
    data = request.get_json(silent=True) or {}
    full_name = (data.get("full_name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    mobile_number = (data.get("mobile_number") or "").strip() or None
    password = data.get("password") or ""
    requested_username = (data.get("username") or "").strip().lower()

    if len(full_name) < 2:
        return jsonify({"error": "Please enter your full name (at least 2 characters)."}), 400
    if not EMAIL_PATTERN.match(email):
        return jsonify({"error": "Please enter a valid email address."}), 400
    if mobile_number and not MOBILE_PATTERN.match(mobile_number):
        return jsonify({"error": "Please enter a valid mobile number (digits, spaces, or +)."}), 400

    pw_error = validate_password_strength(password)
    if pw_error:
        return jsonify({"error": pw_error}), 400

    if "confirm_password" in data and password != (data.get("confirm_password") or ""):
        return jsonify({"error": "Password and Confirm Password do not match."}), 400

    if "agree_terms" in data and data.get("agree_terms") is not True:
        return jsonify({"error": "You must agree to the Terms and Conditions to register."}), 400

    if User.query.filter_by(email=email).first():
        return jsonify({"error": "This email address is already registered. Please log in instead."}), 409

    if requested_username:
        if len(requested_username) < 3:
            return jsonify({"error": "Username must be at least 3 characters."}), 400
        if User.query.filter_by(username=requested_username).first():
            return jsonify({"error": "Username or email is already registered."}), 409
        username = requested_username
    else:
        username = _generate_unique_username(email)

    user = User(
        username=username,
        email=email,
        full_name=full_name,
        mobile_number=mobile_number,
        role="passenger",
        terms_accepted=bool(data.get("agree_terms", True)),
        email_verified=False,
    )
    user.set_password(password)
    db.session.add(user)
    db.session.flush()

    verification_info = _issue_verification_payload(user)

    record_audit(
        actor=email,
        action="USER_REGISTERED",
        resource_type="User",
        resource_id=user.id,
        details=f"Registered account ({verification_info['verification_mode']}).",
    )
    db.session.commit()

    token = generate_auth_token(user, remember_me=False)
    return (
        jsonify(
            {
                "message": "Account created successfully! Please verify your email address.",
                "token": token,
                "user": user.to_dict(),
                "verification": verification_info,
            }
        ),
        201,
    )


@auth_bp.route("/verify-email", methods=["POST"])
@limiter.limit("15 per minute")
def verify_email():
    """Verify a user's email address using either a 6-digit OTP or a signed link token."""
    data = request.get_json(silent=True) or {}
    token = (data.get("token") or "").strip()
    email = (data.get("email") or "").strip().lower()
    otp = (data.get("otp") or "").strip()

    user = None
    if token:
        payload = verify_email_action_token(token, "verify-email")
        if not payload:
            return jsonify({"error": "Verification link is invalid or has expired."}), 400
        user = db.session.get(User, payload.get("user_id"))
    elif email and otp:
        user = User.query.filter_by(email=email).first()
        if not user:
            return jsonify({"error": "Account not found for that email address."}), 404
        exp = _ensure_aware(user.verification_expires_at)
        if not exp or _utc_now() > exp:
            return jsonify({"error": "Verification OTP has expired. Request a new code."}), 400
        if not user.check_verification_otp(otp):
            return jsonify({"error": "Incorrect verification OTP. Please check and try again."}), 400
    else:
        return jsonify({"error": "Provide either a verification token or email + 6-digit OTP."}), 400

    if not user:
        return jsonify({"error": "User account not found."}), 404

    user.email_verified = True
    user.verified_at = _utc_now()
    user.verification_otp_hash = None
    user.verification_expires_at = None

    record_audit(
        actor=user.email,
        action="EMAIL_VERIFIED",
        resource_type="User",
        resource_id=user.id,
        details="Email address verified successfully.",
    )
    db.session.commit()
    return jsonify({"message": "Email verified successfully!", "user": user.to_dict()})


@auth_bp.route("/resend-verification", methods=["POST"])
@limiter.limit("8 per minute")
def resend_verification():
    """Generate and dispatch a new email verification OTP/link."""
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    if not email:
        current = get_current_user()
        if current:
            email = current.email
    if not email:
        return jsonify({"error": "Email address is required."}), 400

    user = User.query.filter_by(email=email).first()
    if not user:
        return jsonify({"error": "No account found with that email address."}), 404
    if user.email_verified:
        return jsonify({"message": "This email is already verified.", "user": user.to_dict()})

    verification_info = _issue_verification_payload(user)
    db.session.commit()
    return jsonify({"verification": verification_info, "user": user.to_dict()})


@auth_bp.route("/login", methods=["POST"])
@limiter.limit("15 per minute")
def login():
    """Authenticate an existing user by email (or username) and password."""
    data = request.get_json(silent=True) or {}
    identifier = (data.get("email") or data.get("username") or "").strip().lower()
    password = data.get("password") or ""
    remember_me = bool(data.get("remember_me", False))

    if not identifier or not password:
        return jsonify({"error": "Email address and password are required."}), 400

    user = User.query.filter(
        (User.email == identifier) | (User.username == identifier)
    ).first()

    if not user or not user.check_password(password):
        return jsonify({"error": "Invalid email address or password."}), 401

    if not user.is_active:
        return jsonify({"error": "This account has been disabled."}), 403

    record_audit(
        actor=user.email,
        action="USER_LOGIN",
        resource_type="User",
        resource_id=user.id,
        details=f"Logged in (remember_me={remember_me}, verified={user.email_verified}).",
    )
    db.session.commit()

    token = generate_auth_token(user, remember_me=remember_me)
    return jsonify(
        {
            "message": f"Welcome back, {user.full_name}!",
            "token": token,
            "remember_me": remember_me,
            "expires_in_seconds": (
                REMEMBER_SESSION_SECONDS if remember_me else SHORT_SESSION_SECONDS
            ),
            "user": user.to_dict(),
        }
    )


@auth_bp.route("/logout", methods=["POST"])
def logout():
    """Invalidate active tokens for the current user by bumping token_version."""
    user = get_current_user()
    if user:
        user.token_version += 1
        record_audit(
            actor=user.email,
            action="USER_LOGOUT",
            resource_type="User",
            resource_id=user.id,
            details="Session ended and active tokens revoked.",
        )
        db.session.commit()
    return jsonify({"message": "Signed out securely."})


@auth_bp.route("/forgot-password", methods=["POST"])
@limiter.limit("8 per minute")
def forgot_password():
    """Initiate a password reset via email OTP / link (honest demo fallback if SMTP unset)."""
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    if not EMAIL_PATTERN.match(email):
        return jsonify({"error": "Please enter a valid registered email address."}), 400

    user = User.query.filter_by(email=email).first()
    if not user:
        return jsonify({"error": "No account is registered with that email address."}), 404

    otp = f"{secrets.randbelow(900000) + 100000}"
    expires_at = _utc_now() + timedelta(minutes=15)
    user.set_reset_otp(otp, expires_at)

    reset_token = generate_email_action_token(user.id, user.email, "reset-password")
    sent_live, detail = _send_auth_email(
        to_email=user.email,
        subject="[AeroNexus] Password Reset Code",
        body=(
            f"Hello {user.full_name},\n\n"
            f"Your password reset OTP is: {otp} (valid for 15 minutes).\n"
            f"If you did not request this, ignore this email.\n"
        ),
    )

    record_audit(
        actor=user.email,
        action="PASSWORD_RESET_REQUESTED",
        resource_type="User",
        resource_id=user.id,
        details=f"Mode={'LIVE_SMTP' if sent_live else 'DEMO_RESET'}",
    )
    db.session.commit()

    resp = {
        "email_sent": sent_live,
        "reset_mode": "LIVE_SMTP" if sent_live else "DEMO_RESET",
        "message": detail
        if sent_live
        else "DEMO MODE: Email server not configured. Use the demo reset OTP below to reset your password.",
    }
    if not sent_live:
        resp["demo_reset_otp"] = otp
        resp["demo_reset_token"] = reset_token
    return jsonify(resp)


@auth_bp.route("/reset-password", methods=["POST"])
@limiter.limit("10 per minute")
def reset_password():
    """Complete password reset after verifying OTP or reset token."""
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    otp = (data.get("otp") or "").strip()
    token = (data.get("token") or "").strip()
    new_password = data.get("new_password") or ""
    confirm_password = data.get("confirm_password") or ""

    if new_password != confirm_password:
        return jsonify({"error": "New Password and Confirm Password do not match."}), 400

    pw_error = validate_password_strength(new_password)
    if pw_error:
        return jsonify({"error": pw_error}), 400

    user = None
    if token:
        payload = verify_email_action_token(token, "reset-password", max_age_seconds=900)
        if not payload:
            return jsonify({"error": "Reset link is invalid or expired."}), 400
        user = db.session.get(User, payload.get("user_id"))
    elif email and otp:
        user = User.query.filter_by(email=email).first()
        if not user:
            return jsonify({"error": "Account not found."}), 404
        exp = _ensure_aware(user.reset_expires_at)
        if not exp or _utc_now() > exp:
            return jsonify({"error": "Reset code has expired. Please request a new one."}), 400
        if not user.check_reset_otp(otp):
            return jsonify({"error": "Incorrect reset OTP."}), 400
    else:
        return jsonify({"error": "Provide your email and 6-digit reset OTP."}), 400

    if not user:
        return jsonify({"error": "Account not found."}), 404

    user.set_password(new_password)
    user.reset_otp_hash = None
    user.reset_expires_at = None
    user.token_version += 1  # Revoke any previously issued sessions

    record_audit(
        actor=user.email,
        action="PASSWORD_RESET_COMPLETED",
        resource_type="User",
        resource_id=user.id,
        details="Password updated and previous sessions invalidated.",
    )
    db.session.commit()
    return jsonify({"message": "Password reset successfully! You can now log in with your new password."})


@auth_bp.route("/me", methods=["GET"])
def current_profile():
    """Return the currently authenticated user profile."""
    user = get_current_user()
    if not user:
        return jsonify({"error": "Not authenticated"}), 401
    return jsonify({"user": user.to_dict()})


@auth_bp.route("/profile", methods=["PATCH"])
@require_auth()
def update_profile():
    """Update editable user profile fields (full_name, mobile_number)."""
    user = g.current_user
    data = request.get_json(silent=True) or {}

    if "full_name" in data:
        full_name = (data.get("full_name") or "").strip()
        if len(full_name) < 2:
            return jsonify({"error": "Full name must be at least 2 characters."}), 400
        user.full_name = full_name

    if "mobile_number" in data:
        mobile = (data.get("mobile_number") or "").strip() or None
        if mobile and not MOBILE_PATTERN.match(mobile):
            return jsonify({"error": "Invalid mobile number format."}), 400
        user.mobile_number = mobile

    record_audit(
        actor=user.email,
        action="PROFILE_UPDATED",
        resource_type="User",
        resource_id=user.id,
        details="Updated user profile details.",
    )
    db.session.commit()
    return jsonify({"message": "Profile updated successfully.", "user": user.to_dict()})
