"""Health-check endpoint for verifying backend and database status."""

from datetime import datetime, timezone
from flask import Blueprint, jsonify
from sqlalchemy import text
from app.extensions import db

health_bp = Blueprint("health", __name__, url_prefix="/api")


@health_bp.route("/health", methods=["GET"])
def health_check():
    """Return service status and verify SQLite/PostgreSQL connectivity."""
    db_status = "connected"
    try:
        db.session.execute(text("SELECT 1"))
    except Exception as exc:  # pragma: no cover - defensive fallback
        db_status = f"error: {exc}"

    return jsonify(
        {
            "status": "ok" if db_status == "connected" else "degraded",
            "service": "AeroNexus Backend API",
            "database": db_status,
            "data_mode": "DEMO_DATA",
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    ), (200 if db_status == "connected" else 503)
