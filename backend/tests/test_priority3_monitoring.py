"""Automated tests for Priority 3 live flight monitoring, OpenSky & weather adapters."""

from unittest.mock import Mock, patch
import pytest
from app import create_app
from app.extensions import db
from app.services import opensky_service
from config.settings import Config


class Priority3TestConfig(Config):
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"


@pytest.fixture
def client():
    app = create_app(Priority3TestConfig)
    with app.test_client() as test_client:
        yield test_client
    with app.app_context():
        db.session.remove()
        db.drop_all()


def test_live_monitoring_demo_mode(client):
    res = client.get("/api/live-monitoring?mode=demo&airport=HYD")
    assert res.status_code == 200
    data = res.get_json()

    assert data["airport_filter"] == "HYD"
    assert data["sources"]["schedule"] == "DEMO_DATA"
    assert data["sources"]["telemetry"] == "DEMO_TELEMETRY"
    assert data["sources"]["weather"] == "DEMO_DATA"
    assert "fetched_at" in data

    # Disruption summary identifies delays, cancellations, and diversions
    summary = data["disruption_summary"]
    assert summary["delayed_count"] >= 1
    assert summary["cancelled_count"] >= 1
    assert summary["diverted_count"] >= 1

    # Weather filtered for HYD and airport hub coordinates present for map
    assert len(data["weather"]) == 1
    assert data["weather"][0]["airport_code"] == "HYD"
    assert data["weather"][0]["data_source"] == "DEMO_DATA"
    assert {a["iata_code"] for a in data["airports"]} == {"HYD", "BOM", "VTZ"}

    # Verify global scope includes international + non-corridor aircraft, location text, and ETA
    global_res = client.get("/api/live-monitoring?mode=demo&scope=global")
    assert global_res.status_code == 200
    gdata = global_res.get_json()
    assert gdata["scope"] == "global"
    assert len(gdata["world_airports"]) >= 20
    countries = {ac["origin_country"] for ac in gdata["telemetry"]}
    assert len(countries) >= 3
    assert all(ac.get("current_location") for ac in gdata["telemetry"])
    for flt in gdata["flights"]:
        assert flt["location_info"]["location_text"]
        assert flt["timing_info"]["eta_summary"]
        assert flt["timing_info"]["estimated_duration_minutes"] > 0


def test_opensky_live_parser_and_honest_fallback(client):
    # Test live OpenSky parsing when TESTING flag is temporarily False
    opensky_service._CACHE.clear()

    fake_response = Mock()
    fake_response.raise_for_status.return_value = None
    fake_response.json.return_value = {
        "time": 1700000000,
        "states": [
            ["800abc", "IGO402 ", "India", 1700000000, 1700000000, 78.4, 17.3, 9500.0, False, 220.0, 290.0]
        ],
    }

    with client.application.app_context():
        client.application.config["TESTING"] = False
        with patch("app.services.opensky_service.requests.get", return_value=fake_response):
            live_data = opensky_service.fetch_opensky_telemetry(force_demo=False)
            assert live_data["source"] == "OPENSKY_LIVE"
            assert live_data["is_live"] is True
            assert live_data["aircraft_states"][0]["callsign"] == "IGO402"

        # Clear cache and simulate OpenSky network failure -> must return DEMO_TELEMETRY
        opensky_service._CACHE.clear()
        with patch(
            "app.services.opensky_service.requests.get",
            side_effect=RuntimeError("Network down"),
        ):
            fallback = opensky_service.fetch_opensky_telemetry(force_demo=False)
            assert fallback["source"] == "DEMO_TELEMETRY"
            assert fallback["is_live"] is False
