"""Flask application factory for AeroNexus."""

from pathlib import Path
from flask import Flask, jsonify, request
from flask_cors import CORS
from config.settings import Config
from app.extensions import db, limiter


def create_app(config_class=Config) -> Flask:
    """Create, configure, and initialize the AeroNexus Flask application."""
    flask_app = Flask(__name__)
    flask_app.config.from_object(config_class)

    # Ensure SQLite instance folder exists when using file-based SQLite
    db_uri = flask_app.config.get("SQLALCHEMY_DATABASE_URI", "")
    if db_uri.startswith("sqlite:///"):
        db_file = Path(db_uri.replace("sqlite:///", "", 1))
        db_file.parent.mkdir(parents=True, exist_ok=True)

    # Initialize extensions
    db.init_app(flask_app)
    if flask_app.config.get("TESTING") and not hasattr(config_class, "RATELIMIT_ENABLED"):
        flask_app.config["RATELIMIT_ENABLED"] = False
    limiter.init_app(flask_app)
    CORS(
        flask_app,
        resources={
            r"/api/*": {
                "origins": flask_app.config["CORS_ORIGINS"],
                "methods": ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
                "allow_headers": ["Content-Type", "Authorization"],
            }
        },
    )

    @flask_app.after_request
    def apply_security_headers(response):
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        if request.path.startswith("/api/"):
            response.headers["Cache-Control"] = "no-store"
        return response

    # Register blueprints
    from app.api.agents import agents_bp
    from app.api.auth import auth_bp
    from app.api.communications import communications_bp
    from app.api.health import health_bp
    from app.api.monitoring import monitoring_bp
    from app.api.operations import operations_bp

    flask_app.register_blueprint(agents_bp)
    flask_app.register_blueprint(auth_bp)
    flask_app.register_blueprint(communications_bp)
    flask_app.register_blueprint(health_bp)
    flask_app.register_blueprint(monitoring_bp)
    flask_app.register_blueprint(operations_bp)

    # Global JSON error handlers
    @flask_app.errorhandler(404)
    def not_found(_error):
        return jsonify({"error": "Resource not found"}), 404

    @flask_app.errorhandler(429)
    def rate_limit_exceeded(_error):
        return jsonify({"error": "Rate limit exceeded. Please wait briefly and try again."}), 429

    @flask_app.errorhandler(500)
    def internal_error(_error):
        return jsonify({"error": "Internal server error"}), 500

    # Create tables, upgrade any missing columns on existing DBs, and seed demo data
    with flask_app.app_context():
        import app.models  # noqa: F401
        from sqlalchemy import inspect, text
        from app.services.notification_service import seed_initial_notifications
        from app.services.seed_data import seed_demo_data

        db.create_all()
        _ensure_user_columns(db.engine, inspect, text)
        seed_demo_data()
        seed_initial_notifications()

    return flask_app


def _ensure_user_columns(engine, inspect, text) -> None:
    """Safely add newly introduced auth columns when upgrading an existing SQLite/Postgres DB."""
    inspector = inspect(engine)
    if "users" not in inspector.get_table_names():
        return

    existing = {col["name"] for col in inspector.get_columns("users")}
    migrations = [
        ("mobile_number", "VARCHAR(30)"),
        ("terms_accepted", "BOOLEAN NOT NULL DEFAULT 1"),
        ("email_verified", "BOOLEAN NOT NULL DEFAULT 0"),
        ("verified_at", "DATETIME"),
        ("verification_otp_hash", "VARCHAR(255)"),
        ("verification_expires_at", "DATETIME"),
        ("reset_otp_hash", "VARCHAR(255)"),
        ("reset_expires_at", "DATETIME"),
        ("token_version", "INTEGER NOT NULL DEFAULT 1"),
    ]
    with engine.begin() as conn:
        for col_name, col_type in migrations:
            if col_name not in existing:
                conn.execute(text(f"ALTER TABLE users ADD COLUMN {col_name} {col_type}"))
        # Mark existing seeded demo users as verified
        conn.execute(
            text(
                "UPDATE users SET email_verified = 1 WHERE username IN ('admin', 'aarav') AND email_verified = 0"
            )
        )
