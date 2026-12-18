"""Automated tests for Priority 1 working foundation."""

import pytest
from app import create_app
from app.extensions import db
from config.settings import Config


class TestConfig(Config):
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"


@pytest.fixture
def client():
    app = create_app(TestConfig)
    with app.test_client() as test_client:
        yield test_client
    with app.app_context():
        db.session.remove()
        db.drop_all()


def test_health_endpoint(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.get_json()
    assert data["status"] == "ok"
    assert data["database"] == "connected"
    assert data["data_mode"] == "DEMO_DATA"


def test_airports_seeded(client):
    res = client.get("/api/airports")
    assert res.status_code == 200
    codes = {a["iata_code"] for a in res.get_json()["airports"]}
    assert codes == {"HYD", "BOM", "VTZ"}


def test_dashboard_summary_and_flights(client):
    summary = client.get("/api/dashboard/summary").get_json()
    assert summary["metrics"]["monitored_airports"] == 3
    assert summary["metrics"]["total_flights"] >= 6
    assert summary["metrics"]["delayed_flights"] >= 1
    assert summary["metrics"]["cancelled_flights"] >= 1
    assert summary["metrics"]["diverted_flights"] >= 1

    hyd_flights = client.get("/api/flights?airport=HYD").get_json()
    assert hyd_flights["count"] >= 4
    for flight in hyd_flights["flights"]:
        assert "HYD" in (
            flight["origin_code"],
            flight["destination_code"],
            flight.get("diverted_to"),
        )


def test_passenger_privacy_masks_contact_fields(client):
    res = client.get("/api/passengers")
    assert res.status_code == 200
    bookings = res.get_json()["bookings"]
    assert len(bookings) >= 4
    for booking in bookings:
        assert "email" not in booking["passenger"]
        assert "phone" not in booking["passenger"]
