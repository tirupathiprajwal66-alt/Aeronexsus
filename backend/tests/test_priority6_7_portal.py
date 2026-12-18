"""Automated tests for Priority 6 (Recovery Planning) and Priority 7 (Passenger Portal)."""

import pytest
from app import create_app
from app.extensions import db
from config.settings import Config


class Priority67TestConfig(Config):
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"


@pytest.fixture
def client():
    app = create_app(Priority67TestConfig)
    with app.test_client() as test_client:
        yield test_client
    with app.app_context():
        db.session.remove()
        db.drop_all()


def test_passenger_portal_overview_contains_no_passenger_pii(client):
    res = client.get("/api/passenger-portal/overview?q=HYD")
    assert res.status_code == 200
    data = res.get_json()

    assert data["data_mode"] == "DEMO_DATA"
    assert len(data["flights"]) >= 4
    assert len(data["announcements"]) >= 2
    assert len(data["airports"]) == 3

    # Ensure zero passenger PII fields leak in public portal overview
    raw_text = str(data).lower()
    assert "aarav" not in raw_text
    assert "priya" not in raw_text
    assert "ax1024" not in raw_text
    assert "@demo.aeronexus.local" not in raw_text


def test_passenger_rebook_request_and_admin_confirmation(client):
    lookup = client.get("/api/bookings/lookup?pnr=AX2048")
    assert lookup.status_code == 200
    assert lookup.get_json()["qr_checkin_path"] == "/qr-checkin?pnr=AX2048"

    req = client.post(
        "/api/bookings/AX2048/rebook-request",
        json={"preferred_flight_number": "6E-905", "note": "Wheelchair"},
    )
    assert req.status_code == 200
    assert req.get_json()["booking"]["booking_status"] == "rebooking_requested"

    # Unauthenticated confirm must fail
    denied = client.post("/api/bookings/AX2048/confirm-rebooking", json={"flight_number": "6E-905"})
    assert denied.status_code == 401

    login = client.post("/api/auth/login", json={"username": "admin", "password": "Admin@123"})
    token = login.get_json()["token"]

    confirmed = client.post(
        "/api/bookings/AX2048/confirm-rebooking",
        headers={"Authorization": f"Bearer {token}"},
        json={"flight_number": "6E-905"},
    )
    assert confirmed.status_code == 200
    body = confirmed.get_json()
    assert body["booking"]["booking_status"] == "rebooked"
    assert body["booking"]["flight_number"] == "6E-905"
