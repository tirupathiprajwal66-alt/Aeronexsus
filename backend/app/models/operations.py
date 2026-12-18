"""Flight, Crew, Baggage, and Disruption database models."""

from app.extensions import db
from app.models.airport import utc_now


class Flight(db.Model):
    """Represents a commercial flight monitored by AeroNexus."""

    __tablename__ = "flights"

    id = db.Column(db.Integer, primary_key=True)
    flight_number = db.Column(db.String(16), unique=True, nullable=False, index=True)
    airline = db.Column(db.String(80), nullable=False)
    origin_code = db.Column(db.String(3), nullable=False, index=True)
    destination_code = db.Column(db.String(3), nullable=False, index=True)
    scheduled_departure = db.Column(db.DateTime(timezone=True), nullable=False)
    estimated_departure = db.Column(db.DateTime(timezone=True), nullable=False)
    scheduled_arrival = db.Column(db.DateTime(timezone=True), nullable=False)
    estimated_arrival = db.Column(db.DateTime(timezone=True), nullable=False)
    status = db.Column(
        db.String(30), default="on_time", nullable=False, index=True
    )  # on_time, delayed, cancelled, diverted, boarding, departed
    delay_minutes = db.Column(db.Integer, default=0, nullable=False)
    gate_number = db.Column(db.String(16), nullable=True)
    diverted_to = db.Column(db.String(3), nullable=True)
    disruption_reason = db.Column(db.String(255), nullable=True)
    aircraft_id = db.Column(db.Integer, db.ForeignKey("aircraft.id"), nullable=True)
    data_source = db.Column(db.String(30), default="DEMO_DATA", nullable=False)
    last_updated = db.Column(
        db.DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )

    aircraft = db.relationship("Aircraft", back_populates="flights")
    bookings = db.relationship("Booking", back_populates="flight", lazy="dynamic")
    baggage_items = db.relationship("Baggage", back_populates="flight", lazy="dynamic")
    crew_members = db.relationship("Crew", back_populates="flight", lazy="dynamic")
    disruptions = db.relationship("Disruption", back_populates="flight", lazy="dynamic")

    def to_dict(self):
        return {
            "id": self.id,
            "flight_number": self.flight_number,
            "airline": self.airline,
            "origin_code": self.origin_code,
            "destination_code": self.destination_code,
            "scheduled_departure": self.scheduled_departure.isoformat(),
            "estimated_departure": self.estimated_departure.isoformat(),
            "scheduled_arrival": self.scheduled_arrival.isoformat(),
            "estimated_arrival": self.estimated_arrival.isoformat(),
            "status": self.status,
            "delay_minutes": self.delay_minutes,
            "gate_number": self.gate_number,
            "diverted_to": self.diverted_to,
            "disruption_reason": self.disruption_reason,
            "aircraft": self.aircraft.to_dict() if self.aircraft else None,
            "data_source": self.data_source,
            "last_updated": self.last_updated.isoformat() if self.last_updated else None,
        }


class Baggage(db.Model):
    """Represents checked baggage linked to a passenger and flight."""

    __tablename__ = "baggage"

    id = db.Column(db.Integer, primary_key=True)
    tag_number = db.Column(db.String(24), unique=True, nullable=False, index=True)
    flight_id = db.Column(db.Integer, db.ForeignKey("flights.id"), nullable=False)
    passenger_id = db.Column(db.Integer, db.ForeignKey("passengers.id"), nullable=False)
    weight_kg = db.Column(db.Float, default=15.0, nullable=False)
    status = db.Column(
        db.String(30), default="checked_in", nullable=False
    )  # checked_in, sorting, loaded, hold, reroute_required, delayed
    current_location = db.Column(db.String(80), nullable=False)
    issue_flag = db.Column(db.Boolean, default=False, nullable=False)
    notes = db.Column(db.String(255), nullable=True)
    updated_at = db.Column(
        db.DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )

    flight = db.relationship("Flight", back_populates="baggage_items")
    passenger = db.relationship("Passenger", back_populates="baggage_items")

    def to_dict(self):
        return {
            "id": self.id,
            "tag_number": self.tag_number,
            "flight_id": self.flight_id,
            "flight_number": self.flight.flight_number if self.flight else None,
            "passenger_id": self.passenger_id,
            "passenger_name": self.passenger.full_name if self.passenger else None,
            "weight_kg": self.weight_kg,
            "status": self.status,
            "current_location": self.current_location,
            "issue_flag": self.issue_flag,
            "notes": self.notes,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


class Crew(db.Model):
    """Represents cockpit and cabin crew members assigned to flights."""

    __tablename__ = "crew"

    id = db.Column(db.Integer, primary_key=True)
    employee_id = db.Column(db.String(20), unique=True, nullable=False, index=True)
    full_name = db.Column(db.String(100), nullable=False)
    role = db.Column(
        db.String(40), nullable=False
    )  # Captain, First Officer, Lead Cabin Crew, Cabin Crew
    base_airport = db.Column(db.String(3), nullable=False)
    assigned_flight_id = db.Column(db.Integer, db.ForeignKey("flights.id"), nullable=True)
    duty_hours_used = db.Column(db.Float, default=4.0, nullable=False)
    max_duty_hours = db.Column(db.Float, default=12.0, nullable=False)
    status = db.Column(
        db.String(30), default="assigned", nullable=False
    )  # assigned, standby, conflict, rest_required
    conflict_note = db.Column(db.String(255), nullable=True)

    flight = db.relationship("Flight", back_populates="crew_members")

    def to_dict(self):
        remaining = round(max(0.0, self.max_duty_hours - self.duty_hours_used), 1)
        return {
            "id": self.id,
            "employee_id": self.employee_id,
            "full_name": self.full_name,
            "role": self.role,
            "base_airport": self.base_airport,
            "assigned_flight_id": self.assigned_flight_id,
            "assigned_flight_number": self.flight.flight_number if self.flight else None,
            "duty_hours_used": self.duty_hours_used,
            "max_duty_hours": self.max_duty_hours,
            "duty_hours_remaining": remaining,
            "status": self.status,
            "conflict_note": self.conflict_note,
        }


class Disruption(db.Model):
    """Represents a detected flight disruption incident."""

    __tablename__ = "disruptions"

    id = db.Column(db.Integer, primary_key=True)
    flight_id = db.Column(db.Integer, db.ForeignKey("flights.id"), nullable=False)
    disruption_type = db.Column(
        db.String(30), nullable=False
    )  # delay, cancellation, diversion, gate_conflict
    severity = db.Column(
        db.String(20), default="medium", nullable=False
    )  # critical, high, medium, low
    description = db.Column(db.String(300), nullable=False)
    status = db.Column(
        db.String(30), default="open", nullable=False
    )  # open, analyzing, resolved
    detected_at = db.Column(db.DateTime(timezone=True), default=utc_now, nullable=False)

    flight = db.relationship("Flight", back_populates="disruptions")

    def to_dict(self):
        return {
            "id": self.id,
            "flight_id": self.flight_id,
            "flight_number": self.flight.flight_number if self.flight else None,
            "disruption_type": self.disruption_type,
            "severity": self.severity,
            "description": self.description,
            "status": self.status,
            "detected_at": self.detected_at.isoformat() if self.detected_at else None,
        }
