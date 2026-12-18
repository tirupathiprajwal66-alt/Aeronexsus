"""Comprehensive automated tests for full AeroNexus user authentication lifecycle."""

import pytest
from app import create_app
from app.extensions import db
from app.models import User
from config.settings import Config


class AuthLifecycleTestConfig(Config):
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"


@pytest.fixture
def client():
    app = create_app(AuthLifecycleTestConfig)
    with app.test_client() as test_client:
        yield test_client
    with app.app_context():
        db.session.remove()
        db.drop_all()


def test_registration_validation_rules(client):
    # Empty password rejected
    empty_pw = client.post(
        "/api/auth/register",
        json={
            "full_name": "Test User",
            "email": "test1@example.com",
            "password": "",
            "confirm_password": "",
            "agree_terms": True,
        },
    )
    assert empty_pw.status_code == 400

    # Password mismatch rejected
    mismatch = client.post(
        "/api/auth/register",
        json={
            "full_name": "Test User",
            "email": "test1@example.com",
            "password": "simple",
            "confirm_password": "other",
            "agree_terms": True,
        },
    )
    assert mismatch.status_code == 400

    # Terms unchecked rejected
    no_terms = client.post(
        "/api/auth/register",
        json={
            "full_name": "Test User",
            "email": "test1@example.com",
            "password": "simple",
            "confirm_password": "simple",
            "agree_terms": False,
        },
    )
    assert no_terms.status_code == 400

    # Simple password accepted without complexity conditions
    ok_reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Simple User",
            "email": "simpleuser@example.com",
            "password": "123",
            "confirm_password": "123",
            "agree_terms": True,
        },
    )
    assert ok_reg.status_code == 201


def test_full_registration_verify_login_logout_and_profile(client):
    # 1. Register new user
    reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Sireesha Rao",
            "email": "sireesha@example.com",
            "mobile_number": "+91 98765 43210",
            "password": "Aero@2026User",
            "confirm_password": "Aero@2026User",
            "agree_terms": True,
        },
    )
    assert reg.status_code == 201
    reg_data = reg.get_json()
    assert reg_data["user"]["email"] == "sireesha@example.com"
    assert reg_data["user"]["email_verified"] is False
    assert "created_at" in reg_data["user"]
    assert "password_hash" not in reg_data["user"]
    assert reg_data["verification"]["verification_mode"] == "DEMO_VERIFICATION"
    demo_otp = reg_data["verification"]["demo_otp"]

    # Confirm password is hashed in DB (not plaintext)
    with client.application.app_context():
        db_user = User.query.filter_by(email="sireesha@example.com").first()
        assert db_user is not None
        assert db_user.password_hash != "Aero@2026User"

    # Duplicate email registration blocked
    dup = client.post(
        "/api/auth/register",
        json={
            "full_name": "Sireesha Clone",
            "email": "sireesha@example.com",
            "password": "Aero@2026User",
            "confirm_password": "Aero@2026User",
            "agree_terms": True,
        },
    )
    assert dup.status_code == 409

    # 2. Verify email with OTP
    verify = client.post(
        "/api/auth/verify-email",
        json={"email": "sireesha@example.com", "otp": demo_otp},
    )
    assert verify.status_code == 200
    assert verify.get_json()["user"]["email_verified"] is True

    # 3. Login with Remember Me
    bad_login = client.post(
        "/api/auth/login",
        json={"email": "sireesha@example.com", "password": "WrongPassword!1"},
    )
    assert bad_login.status_code == 401

    login = client.post(
        "/api/auth/login",
        json={
            "email": "sireesha@example.com",
            "password": "Aero@2026User",
            "remember_me": True,
        },
    )
    assert login.status_code == 200
    login_data = login.get_json()
    token = login_data["token"]
    assert login_data["remember_me"] is True
    assert login_data["expires_in_seconds"] == 2592000

    # 4. Update profile
    prof = client.patch(
        "/api/auth/profile",
        headers={"Authorization": f"Bearer {token}"},
        json={"full_name": "Sireesha K.", "mobile_number": "+91 90000 11111"},
    )
    assert prof.status_code == 200
    assert prof.get_json()["user"]["full_name"] == "Sireesha K."

    # 5. Logout revokes token server-side
    logout = client.post(
        "/api/auth/logout",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert logout.status_code == 200

    me_after_logout = client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert me_after_logout.status_code == 401


def test_forgot_and_reset_password_flow(client):
    client.post(
        "/api/auth/register",
        json={
            "full_name": "Ananya Devi",
            "email": "ananya@example.com",
            "password": "Initial@2026User",
            "confirm_password": "Initial@2026User",
            "agree_terms": True,
        },
    )

    forgot = client.post("/api/auth/forgot-password", json={"email": "ananya@example.com"})
    assert forgot.status_code == 200
    reset_otp = forgot.get_json()["demo_reset_otp"]

    reset = client.post(
        "/api/auth/reset-password",
        json={
            "email": "ananya@example.com",
            "otp": reset_otp,
            "new_password": "Updated@2026User",
            "confirm_password": "Updated@2026User",
        },
    )
    assert reset.status_code == 200

    # Old password fails; new password succeeds
    old_try = client.post(
        "/api/auth/login",
        json={"email": "ananya@example.com", "password": "Initial@2026User"},
    )
    assert old_try.status_code == 401

    new_try = client.post(
        "/api/auth/login",
        json={"email": "ananya@example.com", "password": "Updated@2026User"},
    )
    assert new_try.status_code == 200
