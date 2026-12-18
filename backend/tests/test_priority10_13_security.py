"""Automated security, input validation, rate limiting, and header tests (Priorities 10-13)."""

import pytest
from app import create_app
from app.extensions import db
from config.settings import Config


class SecurityTestConfig(Config):
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    RATELIMIT_ENABLED = True
    RATELIMIT_STORAGE_URI = "memory://"


@pytest.fixture
def client():
    app = create_app(SecurityTestConfig)
    with app.test_client() as test_client:
        yield test_client
    with app.app_context():
        db.session.remove()
        db.drop_all()


def test_security_headers_applied(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.headers.get("X-Content-Type-Options") == "nosniff"
    assert res.headers.get("X-Frame-Options") == "DENY"
    assert res.headers.get("Cache-Control") == "no-store"


def test_validation_rejects_malformed_inputs(client):
    bad_reg = client.post(
        "/api/auth/register",
        json={"username": "ab", "email": "not-an-email", "full_name": "A", "password": "123"},
    )
    assert bad_reg.status_code == 400

    login = client.post("/api/auth/login", json={"username": "admin", "password": "Admin@123"})
    token = login.get_json()["token"]

    same_route = client.post(
        "/api/flights",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "flight_number": "6E-777",
            "airline": "IndiGo",
            "origin_code": "HYD",
            "destination_code": "HYD",
        },
    )
    assert same_route.status_code == 400


def test_login_rate_limiting_enforced(client):
    statuses = []
    for _ in range(17):
        r = client.post(
            "/api/auth/login",
            json={"username": "admin", "password": "wrong-password"},
        )
        statuses.append(r.status_code)
    assert 429 in statuses
