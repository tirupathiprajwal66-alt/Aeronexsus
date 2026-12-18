"""Automated tests for Priority 8 (Notifications & QR) and Priority 9 (CSV & PDF Reports)."""

import pytest
from app import create_app
from app.extensions import db
from config.settings import Config


class Priority89TestConfig(Config):
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"


@pytest.fixture
def client():
    app = create_app(Priority89TestConfig)
    with app.test_client() as test_client:
        yield test_client
    with app.app_context():
        db.session.remove()
        db.drop_all()


def test_notifications_honest_demo_delivery(client):
    # Initial seeded notifications exist
    initial = client.get("/api/notifications")
    assert initial.status_code == 200
    assert initial.get_json()["count"] >= 3

    # In-app notification
    in_app = client.post(
        "/api/notifications",
        json={
            "title": "Gate B04 Update",
            "message": "Please monitor display boards.",
            "channel": "in_app",
            "pnr": "AX2048",
        },
    )
    assert in_app.status_code == 201
    assert in_app.get_json()["notification"]["delivery_status"] == "delivered_in_app"

    # WhatsApp without credentials must NEVER claim sent
    wa = client.post(
        "/api/notifications",
        json={
            "title": "WhatsApp Test",
            "message": "Checking credentials.",
            "channel": "whatsapp",
            "pnr": "AX2048",
        },
    )
    assert wa.status_code == 201
    wa_notif = wa.get_json()["notification"]
    assert wa_notif["delivery_status"] == "demo_not_sent"
    assert "NOT sent" in wa_notif["delivery_detail"]


def test_qr_checkin_generation_and_disclaimer(client):
    res = client.post("/api/qr-checkin/generate", json={"pnr": "AX4096"})
    assert res.status_code == 201
    data = res.get_json()

    assert data["qr_image_data_url"].startswith("data:image/png;base64,")
    assert "NOT AN OFFICIAL AIRLINE BOARDING PASS" in data["record"]["disclaimer"]
    assert data["record"]["is_demo_only"] is True

    hist = client.get("/api/qr-checkin/history")
    assert hist.status_code == 200
    assert hist.get_json()["count"] >= 1


def test_reports_overview_csv_and_pdf_exports(client):
    overview = client.get("/api/reports/overview")
    assert overview.status_code == 200
    metrics = overview.get_json()["metrics"]
    assert metrics["total_monitored_flights"] >= 6

    csv_res = client.get("/api/reports/export/csv")
    assert csv_res.status_code == 200
    assert "text/csv" in csv_res.content_type
    assert "AeroNexus Operational" in csv_res.get_data(as_text=True)

    pdf_res = client.get("/api/reports/export/pdf")
    assert pdf_res.status_code == 200
    assert "application/pdf" in pdf_res.content_type
    assert pdf_res.data.startswith(b"%PDF")
