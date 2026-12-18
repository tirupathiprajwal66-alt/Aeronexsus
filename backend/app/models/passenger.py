"""Passenger and Booking database models."""

from app.extensions import db
from app.models.airport import utc_now


class Passenger(db.Model):
    """Represents a passenger in the demo booking system."""

    __tablename__ = "passengers"

    id = db.Column(db.Integer, primary_key=True)
    full_name = db.Column(db.String(100), nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    phone = db.Column(db.String(30), nullable=True)
    loyalty_tier = db.Column(
        db.String(20), default="Standard", nullable=False
    )  # Platinum, Gold, Silver, Standard
    special_assistance = db.Column(db.String(120), nullable=True)
    data_source = db.Column(db.String(30), default="DEMO_DATA", nullable=False)

    bookings = db.relationship("Booking", back_populates="passenger", lazy="dynamic")
    baggage_items = db.relationship("Baggage", back_populates="passenger", lazy="dynamic")

    def to_dict(self, include_contact=False):
        data = {
            "id": self.id,
            "full_name": self.full_name,
            "loyalty_tier": self.loyalty_tier,
            "special_assistance": self.special_assistance,
            "data_source": self.data_source,
        }
        if include_contact:
            data["email"] = self.email
            data["phone"] = self.phone
        return data


class Booking(db.Model):
    """Links a passenger to a flight with PNR and connection status."""

    __tablename__ = "bookings"

    id = db.Column(db.Integer, primary_key=True)
    pnr = db.Column(db.String(10), unique=True, nullable=False, index=True)
    passenger_id = db.Column(db.Integer, db.ForeignKey("passengers.id"), nullable=False)
    flight_id = db.Column(db.Integer, db.ForeignKey("flights.id"), nullable=False)
    seat_number = db.Column(db.String(6), nullable=True)
    cabin_class = db.Column(db.String(20), default="Economy", nullable=False)
    has_connecting_flight = db.Column(db.Boolean, default=False, nullable=False)
    connecting_flight_number = db.Column(db.String(16), nullable=True)
    booking_status = db.Column(
        db.String(30), default="confirmed", nullable=False
    )  # confirmed, impacted, rebooking_requested, rebooked
    checked_in = db.Column(db.Boolean, default=False, nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=utc_now, nullable=False)

    passenger = db.relationship("Passenger", back_populates="bookings")
    flight = db.relationship("Flight", back_populates="bookings")

    def to_dict(self, include_contact=False):
        return {
            "id": self.id,
            "pnr": self.pnr,
            "passenger": (
                self.passenger.to_dict(include_contact=include_contact)
                if self.passenger
                else None
            ),
            "flight_id": self.flight_id,
            "flight_number": self.flight.flight_number if self.flight else None,
            "flight_status": self.flight.status if self.flight else None,
            "origin_code": self.flight.origin_code if self.flight else None,
            "destination_code": self.flight.destination_code if self.flight else None,
            "seat_number": self.seat_number,
            "cabin_class": self.cabin_class,
            "has_connecting_flight": self.has_connecting_flight,
            "connecting_flight_number": self.connecting_flight_number,
            "booking_status": self.booking_status,
            "checked_in": self.checked_in,
        }
