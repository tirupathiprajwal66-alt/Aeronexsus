"""Airport, Aircraft, and Gate database models."""

from datetime import datetime, timezone
from app.extensions import db


def utc_now():
    return datetime.now(timezone.utc)


class Airport(db.Model):
    """Represents a supported airport (HYD, BOM, VTZ, or connected hubs)."""

    __tablename__ = "airports"

    id = db.Column(db.Integer, primary_key=True)
    iata_code = db.Column(db.String(3), unique=True, nullable=False, index=True)
    icao_code = db.Column(db.String(4), unique=True, nullable=False)
    name = db.Column(db.String(120), nullable=False)
    city = db.Column(db.String(80), nullable=False)
    country = db.Column(db.String(60), default="India", nullable=False)
    latitude = db.Column(db.Float, nullable=False)
    longitude = db.Column(db.Float, nullable=False)
    timezone_name = db.Column(db.String(64), default="Asia/Kolkata", nullable=False)
    is_primary_hub = db.Column(db.Boolean, default=True, nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=utc_now, nullable=False)

    gates = db.relationship("Gate", back_populates="airport", lazy="dynamic")

    def to_dict(self):
        return {
            "id": self.id,
            "iata_code": self.iata_code,
            "icao_code": self.icao_code,
            "name": self.name,
            "city": self.city,
            "country": self.country,
            "latitude": self.latitude,
            "longitude": self.longitude,
            "timezone_name": self.timezone_name,
            "is_primary_hub": self.is_primary_hub,
        }


class Aircraft(db.Model):
    """Represents an aircraft tracked in the fleet or telemetry feed."""

    __tablename__ = "aircraft"

    id = db.Column(db.Integer, primary_key=True)
    registration = db.Column(db.String(20), unique=True, nullable=False, index=True)
    icao24 = db.Column(db.String(12), unique=True, nullable=True, index=True)
    model = db.Column(db.String(60), nullable=False)
    airline = db.Column(db.String(80), nullable=False)
    seat_capacity = db.Column(db.Integer, default=180, nullable=False)
    status = db.Column(db.String(30), default="active", nullable=False)
    data_source = db.Column(db.String(30), default="DEMO_DATA", nullable=False)

    flights = db.relationship("Flight", back_populates="aircraft", lazy="dynamic")

    def to_dict(self):
        return {
            "id": self.id,
            "registration": self.registration,
            "icao24": self.icao24,
            "model": self.model,
            "airline": self.airline,
            "seat_capacity": self.seat_capacity,
            "status": self.status,
            "data_source": self.data_source,
        }


class Gate(db.Model):
    """Represents an airport boarding gate."""

    __tablename__ = "gates"

    id = db.Column(db.Integer, primary_key=True)
    airport_code = db.Column(
        db.String(3), db.ForeignKey("airports.iata_code"), nullable=False, index=True
    )
    gate_number = db.Column(db.String(16), nullable=False)
    terminal = db.Column(db.String(20), default="T1", nullable=False)
    status = db.Column(
        db.String(30), default="available", nullable=False
    )  # available, occupied, maintenance, conflict
    aircraft_type_limit = db.Column(db.String(40), default="Narrow/Wide", nullable=False)
    assigned_flight_number = db.Column(db.String(16), nullable=True)
    updated_at = db.Column(
        db.DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )

    airport = db.relationship("Airport", back_populates="gates")

    __table_args__ = (
        db.UniqueConstraint("airport_code", "gate_number", name="uq_airport_gate"),
    )

    def to_dict(self):
        return {
            "id": self.id,
            "airport_code": self.airport_code,
            "gate_number": self.gate_number,
            "terminal": self.terminal,
            "status": self.status,
            "aircraft_type_limit": self.aircraft_type_limit,
            "assigned_flight_number": self.assigned_flight_number,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
