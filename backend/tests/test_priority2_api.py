"""Automated tests for Priority 2 auth, RBAC, PNR lookup, and operational updates."""

import pytest
from app import create_app
from app.extensions import db
from config.settings import Config


class Priority2TestConfig(Config):
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"


@pytest.fixture
def client():
    app = create_app(Priority2TestConfig)
    with app.test_client() as test_client:
        yield test_client
    with app.app_context():
        db.session.remove()
        db.drop_all()


def _login(client, username, password):
    res = client.post("/api/auth/login", json={"username": username, "password": password})
    assert res.status_code == 200
    return res.get_json()["token"]


def test_register_and_rbac_protection(client):
    reg = client.post(
        "/api/auth/register",
        json={
            "username": "kavya",
            "email": "kavya@demo.local",
            "full_name": "Kavya Rao",
            "password": "Password@123",
        },
    )
    assert reg.status_code == 201
    passenger_token = reg.get_json()["token"]
    assert reg.get_json()["user"]["role"] == "passenger"

    # Passenger cannot create flights
    denied = client.post(
        "/api/flights",
        headers={"Authorization": f"Bearer {passenger_token}"},
        json={
            "flight_number": "6E-999",
            "airline": "IndiGo",
            "origin_code": "HYD",
            "destination_code": "BOM",
        },
    )
    assert denied.status_code == 403


def test_admin_can_create_flight_and_update_gate(client):
    admin_token = _login(client, "admin", "Admin@123")

    created = client.post(
        "/api/flights",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={
            "flight_number": "6E-888",
            "airline": "IndiGo",
            "origin_code": "HYD",
            "destination_code": "VTZ",
            "status": "delayed",
            "delay_minutes": 40,
            "gate_number": "A14",
        },
    )
    assert created.status_code == 201
    assert created.get_json()["flight"]["flight_number"] == "6E-888"

    logs = client.get("/api/audit-logs").get_json()["audit_logs"]
    assert any(entry["action"] == "CREATE_FLIGHT" for entry in logs)


def test_pnr_lookup_and_rebooking_request(client):
    lookup = client.get("/api/bookings/lookup?pnr=AX2048")
    assert lookup.status_code == 200
    data = lookup.get_json()
    assert data["flight"]["flight_number"] == "AI-518"
    assert len(data["alternatives"]) >= 1

    rebook = client.post(
        "/api/bookings/AX2048/rebook-request",
        json={"preferred_flight_number": "6E-905", "note": "Wheelchair required"},
    )
    assert rebook.status_code == 200
    assert rebook.get_json()["booking"]["booking_status"] == "rebooking_requested"


def test_config_status_hides_secrets(client):
    res = client.get("/api/system/config-status")
    assert res.status_code == 200
    payload = res.get_json()
    assert "integrations" in payload
    assert isinstance(payload["integrations"]["groq_llm"], bool)
