"""Export all SQLAlchemy models so SQLAlchemy discovers every table."""

from app.models.ai_recovery import AgentRun, RecoveryPlan
from app.models.airport import Aircraft, Airport, Gate
from app.models.notifications import Notification, QrCheckinRecord
from app.models.operations import Baggage, Crew, Disruption, Flight
from app.models.passenger import Booking, Passenger
from app.models.user import AuditLog, User

__all__ = [
    "AgentRun",
    "RecoveryPlan",
    "Airport",
    "Aircraft",
    "Gate",
    "Notification",
    "QrCheckinRecord",
    "Flight",
    "Baggage",
    "Crew",
    "Disruption",
    "Passenger",
    "Booking",
    "User",
    "AuditLog",
]
