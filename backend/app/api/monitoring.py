"""REST API endpoint for Priority 3 & Global live flight monitoring."""

from flask import Blueprint, jsonify, request
from app.services.airports_catalog import WORLD_AIRPORTS
from app.services.flight_monitor_service import get_live_monitoring_snapshot

monitoring_bp = Blueprint("monitoring", __name__, url_prefix="/api")


@monitoring_bp.route("/live-monitoring", methods=["GET"])
def live_monitoring():
    """Return unified flight schedule, disruption classification, OpenSky telemetry, and weather."""
    airport_code = request.args.get("airport", "")
    status_filter = request.args.get("status", "")
    mode = request.args.get("mode", "auto").strip().lower()
    scope = request.args.get("scope", "global").strip().lower()
    force_demo = mode == "demo"

    snapshot = get_live_monitoring_snapshot(
        airport_code=airport_code,
        status_filter=status_filter,
        force_demo=force_demo,
        scope=scope,
    )
    return jsonify(snapshot)


@monitoring_bp.route("/world-airports", methods=["GET"])
def list_world_airports():
    """Return reference catalog of Indian and international airports."""
    return jsonify({"count": len(WORLD_AIRPORTS), "airports": WORLD_AIRPORTS})
