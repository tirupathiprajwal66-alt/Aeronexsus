"""Core REST API endpoints for Priority 1 & Priority 2 operations."""

from datetime import datetime, timedelta, timezone
from flask import Blueprint, current_app, g, jsonify, request
from sqlalchemy import or_
from app.extensions import db
from app.models import (
    Airport,
    AuditLog,
    Baggage,
    Booking,
    Crew,
    Disruption,
    Flight,
    Gate,
)
from app.utils.auth_helpers import record_audit, require_auth

operations_bp = Blueprint("operations", __name__, url_prefix="/api")

VALID_FLIGHT_STATUSES = {
    "on_time",
    "delayed",
    "cancelled",
    "diverted",
    "boarding",
    "departed",
}
VALID_GATE_STATUSES = {"available", "occupied", "maintenance", "conflict"}
VALID_BAGGAGE_STATUSES = {
    "checked_in",
    "sorting",
    "loaded",
    "hold",
    "reroute_required",
    "delayed",
}
VALID_CREW_STATUSES = {"assigned", "standby", "conflict", "rest_required"}


@operations_bp.route("/dashboard/summary", methods=["GET"])
def get_dashboard_summary():
    """Return high-level KPI metrics across HYD, BOM, and VTZ."""
    airport_code = request.args.get("airport", "").strip().upper()

    flight_query = Flight.query
    gate_query = Gate.query
    crew_query = Crew.query

    if airport_code:
        flight_query = flight_query.filter(
            or_(
                Flight.origin_code == airport_code,
                Flight.destination_code == airport_code,
                Flight.diverted_to == airport_code,
            )
        )
        gate_query = gate_query.filter(Gate.airport_code == airport_code)
        crew_query = crew_query.filter(Crew.base_airport == airport_code)

    flights = flight_query.all()
    flight_ids = [f.id for f in flights]

    delayed_count = sum(1 for f in flights if f.status == "delayed")
    cancelled_count = sum(1 for f in flights if f.status == "cancelled")
    diverted_count = sum(1 for f in flights if f.status == "diverted")
    on_time_count = sum(1 for f in flights if f.status == "on_time")

    impacted_bookings = (
        Booking.query.filter(
            Booking.flight_id.in_(flight_ids),
            Booking.booking_status.in_(["impacted", "rebooking_requested"]),
        ).count()
        if flight_ids
        else 0
    )

    available_gates = gate_query.filter(Gate.status == "available").count()
    total_gates = gate_query.count()

    baggage_issues = (
        Baggage.query.filter(
            Baggage.flight_id.in_(flight_ids),
            Baggage.issue_flag.is_(True),
        ).count()
        if flight_ids
        else 0
    )

    crew_conflicts = crew_query.filter(Crew.status == "conflict").count()
    open_disruptions = (
        Disruption.query.filter(
            Disruption.flight_id.in_(flight_ids),
            Disruption.status == "open",
        ).count()
        if flight_ids
        else 0
    )

    return jsonify(
        {
            "airport_filter": airport_code or "ALL",
            "data_mode": "DEMO_DATA",
            "metrics": {
                "monitored_airports": Airport.query.filter_by(is_primary_hub=True).count(),
                "total_flights": len(flights),
                "on_time_flights": on_time_count,
                "delayed_flights": delayed_count,
                "cancelled_flights": cancelled_count,
                "diverted_flights": diverted_count,
                "affected_passengers": impacted_bookings,
                "available_gates": available_gates,
                "total_gates": total_gates,
                "baggage_issues": baggage_issues,
                "crew_conflicts": crew_conflicts,
                "open_disruptions": open_disruptions,
            },
        }
    )


@operations_bp.route("/airports", methods=["GET"])
def list_airports():
    """List supported airports."""
    airports = Airport.query.order_by(Airport.iata_code.asc()).all()
    return jsonify({"airports": [a.to_dict() for a in airports]})


@operations_bp.route("/flights", methods=["GET"])
def list_flights():
    """List monitored flights with optional airport and status filters."""
    airport_code = request.args.get("airport", "").strip().upper()
    status_filter = request.args.get("status", "").strip().lower()

    query = Flight.query
    if airport_code:
        query = query.filter(
            or_(
                Flight.origin_code == airport_code,
                Flight.destination_code == airport_code,
                Flight.diverted_to == airport_code,
            )
        )
    if status_filter:
        query = query.filter(Flight.status == status_filter)

    flights = query.order_by(Flight.scheduled_departure.asc()).all()
    return jsonify(
        {
            "count": len(flights),
            "data_mode": "DEMO_DATA",
            "flights": [f.to_dict() for f in flights],
        }
    )


@operations_bp.route("/flights", methods=["POST"])
@require_auth("admin")
def create_flight():
    """Create a new demo flight record (Admin only)."""
    data = request.get_json(silent=True) or {}
    flight_number = (data.get("flight_number") or "").strip().upper()
    airline = (data.get("airline") or "").strip()
    origin_code = (data.get("origin_code") or "").strip().upper()
    destination_code = (data.get("destination_code") or "").strip().upper()
    gate_number = (data.get("gate_number") or "").strip().upper() or None
    status = (data.get("status") or "on_time").strip().lower()
    delay_minutes = int(data.get("delay_minutes") or 0)
    disruption_reason = (data.get("disruption_reason") or "").strip() or None

    if not flight_number or not airline or len(origin_code) != 3 or len(destination_code) != 3:
        return jsonify({"error": "Flight number, airline, origin, and destination are required."}), 400
    if origin_code == destination_code:
        return jsonify({"error": "Origin and destination airports must differ."}), 400
    if status not in VALID_FLIGHT_STATUSES:
        return jsonify({"error": "Invalid flight status."}), 400
    if Flight.query.filter_by(flight_number=flight_number).first():
        return jsonify({"error": f"Flight {flight_number} already exists."}), 409

    now = datetime.now(timezone.utc)
    sched_dep = now + timedelta(hours=2)
    est_dep = sched_dep + timedelta(minutes=delay_minutes)
    sched_arr = sched_dep + timedelta(minutes=90)
    est_arr = sched_arr + timedelta(minutes=delay_minutes)

    flight = Flight(
        flight_number=flight_number,
        airline=airline,
        origin_code=origin_code,
        destination_code=destination_code,
        scheduled_departure=sched_dep,
        estimated_departure=est_dep,
        scheduled_arrival=sched_arr,
        estimated_arrival=est_arr,
        status=status,
        delay_minutes=max(0, delay_minutes),
        gate_number=gate_number,
        disruption_reason=disruption_reason,
        data_source="DEMO_DATA",
    )
    db.session.add(flight)
    db.session.flush()

    if status in {"delayed", "cancelled", "diverted"}:
        db.session.add(
            Disruption(
                flight_id=flight.id,
                disruption_type="cancellation" if status == "cancelled" else ("diversion" if status == "diverted" else "delay"),
                severity="critical" if status == "cancelled" else "high",
                description=disruption_reason or f"Flight {flight_number} marked {status}.",
                status="open",
            )
        )

    record_audit(
        actor=g.current_user.username,
        action="CREATE_FLIGHT",
        resource_type="Flight",
        resource_id=flight_number,
        details=f"Added {flight_number} ({origin_code} -> {destination_code}) as {status}.",
    )
    db.session.commit()
    return jsonify({"flight": flight.to_dict()}), 201


@operations_bp.route("/flights/<int:flight_id>", methods=["PATCH"])
@require_auth("admin")
def update_flight(flight_id: int):
    """Update a flight's operational status, delay, gate, or diversion (Admin only)."""
    flight = db.session.get(Flight, flight_id)
    if not flight:
        return jsonify({"error": "Flight not found"}), 404

    data = request.get_json(silent=True) or {}
    if "status" in data:
        new_status = (data["status"] or "").strip().lower()
        if new_status not in VALID_FLIGHT_STATUSES:
            return jsonify({"error": "Invalid flight status"}), 400
        flight.status = new_status

    if "delay_minutes" in data:
        delay_mins = max(0, int(data["delay_minutes"] or 0))
        flight.delay_minutes = delay_mins
        flight.estimated_departure = flight.scheduled_departure + timedelta(minutes=delay_mins)
        flight.estimated_arrival = flight.scheduled_arrival + timedelta(minutes=delay_mins)

    if "gate_number" in data:
        flight.gate_number = (data["gate_number"] or "").strip().upper() or None

    if "diverted_to" in data:
        flight.diverted_to = (data["diverted_to"] or "").strip().upper() or None

    if "disruption_reason" in data:
        flight.disruption_reason = (data["disruption_reason"] or "").strip() or None

    record_audit(
        actor=g.current_user.username,
        action="UPDATE_FLIGHT",
        resource_type="Flight",
        resource_id=flight.flight_number,
        details=f"Updated status={flight.status}, delay={flight.delay_minutes}m, gate={flight.gate_number}.",
    )
    db.session.commit()
    return jsonify({"flight": flight.to_dict()})


@operations_bp.route("/gates", methods=["GET"])
def list_gates():
    """List airport gates with optional airport filter."""
    airport_code = request.args.get("airport", "").strip().upper()
    query = Gate.query
    if airport_code:
        query = query.filter(Gate.airport_code == airport_code)
    gates = query.order_by(Gate.airport_code.asc(), Gate.gate_number.asc()).all()
    return jsonify({"count": len(gates), "gates": [g_item.to_dict() for g_item in gates]})


@operations_bp.route("/gates/<int:gate_id>", methods=["PATCH"])
@require_auth("admin")
def update_gate(gate_id: int):
    """Update gate status or assigned flight (Admin only)."""
    gate = db.session.get(Gate, gate_id)
    if not gate:
        return jsonify({"error": "Gate not found"}), 404

    data = request.get_json(silent=True) or {}
    if "status" in data:
        new_status = (data["status"] or "").strip().lower()
        if new_status not in VALID_GATE_STATUSES:
            return jsonify({"error": "Invalid gate status"}), 400
        gate.status = new_status

    if "assigned_flight_number" in data:
        assigned = (data["assigned_flight_number"] or "").strip().upper() or None
        gate.assigned_flight_number = assigned
        if assigned and gate.status == "available":
            gate.status = "occupied"
        elif not assigned and gate.status == "occupied":
            gate.status = "available"

    record_audit(
        actor=g.current_user.username,
        action="UPDATE_GATE",
        resource_type="Gate",
        resource_id=f"{gate.airport_code}-{gate.gate_number}",
        details=f"Status={gate.status}, flight={gate.assigned_flight_number or 'None'}.",
    )
    db.session.commit()
    return jsonify({"gate": gate.to_dict()})


@operations_bp.route("/passengers", methods=["GET"])
def list_bookings():
    """List demo passenger bookings without exposing raw private contact details."""
    bookings = Booking.query.order_by(Booking.id.asc()).all()
    return jsonify(
        {
            "count": len(bookings),
            "data_mode": "DEMO_DATA",
            "bookings": [b.to_dict(include_contact=False) for b in bookings],
        }
    )


@operations_bp.route("/passenger-portal/overview", methods=["GET"])
def passenger_portal_overview():
    """Public passenger portal feed: flights, announcements, and airports (no passenger PII)."""
    from app.services.weather_service import fetch_airport_weather

    search = request.args.get("q", "").strip().upper()
    airport_code = request.args.get("airport", "").strip().upper()

    flight_query = Flight.query
    if airport_code:
        flight_query = flight_query.filter(
            or_(
                Flight.origin_code == airport_code,
                Flight.destination_code == airport_code,
                Flight.diverted_to == airport_code,
            )
        )
    if search:
        flight_query = flight_query.filter(
            or_(
                Flight.flight_number.ilike(f"%{search}%"),
                Flight.airline.ilike(f"%{search}%"),
                Flight.origin_code.ilike(f"%{search}%"),
                Flight.destination_code.ilike(f"%{search}%"),
            )
        )

    flights = flight_query.order_by(Flight.scheduled_departure.asc()).all()
    airports = Airport.query.order_by(Airport.iata_code.asc()).all()
    weather = fetch_airport_weather(airport_filter=airport_code, force_demo=True)

    announcements = [
        {
            "flight_number": f.flight_number,
            "airline": f.airline,
            "route": f"{f.origin_code} -> {f.destination_code}",
            "status": f.status,
            "delay_minutes": f.delay_minutes,
            "diverted_to": f.diverted_to,
            "message": f.disruption_reason or f"Flight {f.flight_number} status is {f.status}.",
        }
        for f in flights
        if f.status in {"delayed", "cancelled", "diverted"}
    ]

    return jsonify(
        {
            "data_mode": "DEMO_DATA",
            "flights": [f.to_dict() for f in flights],
            "announcements": announcements,
            "airports": [a.to_dict() for a in airports],
            "weather": weather["airports"],
        }
    )


@operations_bp.route("/bookings/lookup", methods=["GET"])
def lookup_booking():
    """Look up a single booking by exact PNR without exposing any other passengers' records."""
    pnr = request.args.get("pnr", "").strip().upper()
    if not pnr:
        return jsonify({"error": "Provide your PNR code (for example, AX2048)."}), 400

    booking = Booking.query.filter(Booking.pnr == pnr).first()
    if not booking:
        return jsonify({"error": f"No demo booking found for PNR {pnr}."}), 404

    booked_flight = booking.flight
    alternatives = []
    if booked_flight:
        alternatives = (
            Flight.query.filter(
                Flight.origin_code == booked_flight.origin_code,
                Flight.destination_code == booked_flight.destination_code,
                Flight.id != booked_flight.id,
                Flight.status.in_(["on_time", "boarding"]),
            )
            .order_by(Flight.scheduled_departure.asc())
            .all()
        )

    return jsonify(
        {
            "data_mode": "DEMO_DATA",
            "booking": booking.to_dict(include_contact=False),
            "flight": booked_flight.to_dict() if booked_flight else None,
            "alternatives": [alt.to_dict() for alt in alternatives],
            "qr_checkin_path": f"/qr-checkin?pnr={booking.pnr}",
        }
    )


@operations_bp.route("/bookings/<string:pnr>/rebook-request", methods=["POST"])
def request_rebooking(pnr: str):
    """Submit a passenger rebooking assistance request for human agent review."""
    booking = Booking.query.filter_by(pnr=pnr.strip().upper()).first()
    if not booking:
        return jsonify({"error": "Booking PNR not found."}), 404

    data = request.get_json(silent=True) or {}
    preferred_flight = (data.get("preferred_flight_number") or "").strip().upper()
    note = (data.get("note") or "").strip()

    booking.booking_status = "rebooking_requested"
    record_audit(
        actor=f"PASSENGER:{booking.pnr}",
        action="REBOOKING_REQUESTED",
        resource_type="Booking",
        resource_id=booking.pnr,
        details=f"Preferred flight: {preferred_flight or 'Next available'}. Note: {note or 'None'}",
    )
    db.session.commit()
    return jsonify(
        {
            "message": f"Rebooking assistance request submitted for PNR {booking.pnr}.",
            "booking": booking.to_dict(include_contact=False),
        }
    )


@operations_bp.route("/bookings/<string:pnr>/confirm-rebooking", methods=["POST"])
@require_auth("admin")
def confirm_rebooking(pnr: str):
    """Confirm a passenger rebooking onto an available flight (Human-approved Admin action)."""
    booking = Booking.query.filter_by(pnr=pnr.strip().upper()).first()
    if not booking:
        return jsonify({"error": "Booking PNR not found."}), 404

    data = request.get_json(silent=True) or {}
    target_flight_num = (data.get("flight_number") or "").strip().upper()

    if target_flight_num:
        target_flight = Flight.query.filter_by(flight_number=target_flight_num).first()
        if not target_flight:
            return jsonify({"error": f"Target flight {target_flight_num} not found."}), 404
        booking.flight_id = target_flight.id

    booking.booking_status = "rebooked"
    record_audit(
        actor=g.current_user.username,
        action="CONFIRM_REBOOKING",
        resource_type="Booking",
        resource_id=booking.pnr,
        details=f"Rebooked PNR {booking.pnr} onto {target_flight_num or booking.flight.flight_number}.",
    )
    db.session.commit()
    return jsonify(
        {
            "message": f"Booking {booking.pnr} rebooked successfully.",
            "booking": booking.to_dict(include_contact=False),
        }
    )


@operations_bp.route("/baggage", methods=["GET"])
def list_baggage():
    """List baggage records and coordination flags."""
    items = Baggage.query.order_by(Baggage.id.asc()).all()
    return jsonify({"count": len(items), "baggage": [item.to_dict() for item in items]})


@operations_bp.route("/baggage/<int:bag_id>", methods=["PATCH"])
@require_auth("admin")
def update_baggage(bag_id: int):
    """Update baggage tracking status and issue flag (Admin only)."""
    bag = db.session.get(Baggage, bag_id)
    if not bag:
        return jsonify({"error": "Baggage record not found"}), 404

    data = request.get_json(silent=True) or {}
    if "status" in data:
        new_status = (data["status"] or "").strip().lower()
        if new_status not in VALID_BAGGAGE_STATUSES:
            return jsonify({"error": "Invalid baggage status"}), 400
        bag.status = new_status
    if "current_location" in data:
        bag.current_location = (data["current_location"] or "").strip() or bag.current_location
    if "issue_flag" in data:
        bag.issue_flag = bool(data["issue_flag"])
    if "notes" in data:
        bag.notes = (data["notes"] or "").strip() or None

    record_audit(
        actor=g.current_user.username,
        action="UPDATE_BAGGAGE",
        resource_type="Baggage",
        resource_id=bag.tag_number,
        details=f"Status={bag.status}, issue_flag={bag.issue_flag}, location={bag.current_location}.",
    )
    db.session.commit()
    return jsonify({"baggage": bag.to_dict()})


@operations_bp.route("/crew", methods=["GET"])
def list_crew():
    """List crew assignments and duty-hour status."""
    members = Crew.query.order_by(Crew.employee_id.asc()).all()
    return jsonify({"count": len(members), "crew": [m.to_dict() for m in members]})


@operations_bp.route("/crew/<int:crew_id>", methods=["PATCH"])
@require_auth("admin")
def update_crew(crew_id: int):
    """Update crew status or conflict note (Admin only)."""
    member = db.session.get(Crew, crew_id)
    if not member:
        return jsonify({"error": "Crew member not found"}), 404

    data = request.get_json(silent=True) or {}
    if "status" in data:
        new_status = (data["status"] or "").strip().lower()
        if new_status not in VALID_CREW_STATUSES:
            return jsonify({"error": "Invalid crew status"}), 400
        member.status = new_status
    if "conflict_note" in data:
        member.conflict_note = (data["conflict_note"] or "").strip() or None

    record_audit(
        actor=g.current_user.username,
        action="UPDATE_CREW",
        resource_type="Crew",
        resource_id=member.employee_id,
        details=f"Status={member.status}, note={member.conflict_note or 'None'}.",
    )
    db.session.commit()
    return jsonify({"crew": member.to_dict()})


@operations_bp.route("/disruptions", methods=["GET"])
def list_disruptions():
    """List active and historical disruption incidents."""
    incidents = Disruption.query.order_by(Disruption.detected_at.desc()).all()
    return jsonify(
        {"count": len(incidents), "disruptions": [d.to_dict() for d in incidents]}
    )


@operations_bp.route("/audit-logs", methods=["GET"])
def list_audit_logs():
    """Return latest audit trail entries."""
    limit = min(int(request.args.get("limit", 50)), 200)
    logs = AuditLog.query.order_by(AuditLog.created_at.desc()).limit(limit).all()
    return jsonify({"count": len(logs), "audit_logs": [entry.to_dict() for entry in logs]})


@operations_bp.route("/system/config-status", methods=["GET"])
def system_config_status():
    """Safely report which external integrations are configured without leaking secrets."""
    cfg = current_app.config
    return jsonify(
        {
            "environment": cfg.get("FLASK_ENV", "development"),
            "database_backend": "PostgreSQL"
            if "postgresql" in cfg.get("SQLALCHEMY_DATABASE_URI", "")
            else "SQLite (Development)",
            "integrations": {
                "groq_llm": bool(cfg.get("GROQ_API_KEY")),
                "opensky_telemetry": bool(cfg.get("OPENSKY_USERNAME")),
                "weather_api": bool(cfg.get("OPENWEATHER_API_KEY")),
                "flight_schedule_api": bool(cfg.get("AVIATIONSTACK_API_KEY")),
                "email_smtp": bool(cfg.get("SMTP_HOST") and cfg.get("SMTP_USER")),
                "whatsapp_cloud_api": bool(
                    cfg.get("WHATSAPP_TOKEN") and cfg.get("WHATSAPP_PHONE_NUMBER_ID")
                ),
            },
            "groq_model": cfg.get("GROQ_MODEL", "llama-3.3-70b-versatile"),
        }
    )
