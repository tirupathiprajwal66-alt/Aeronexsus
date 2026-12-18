"""Idempotent demo data seeder for Priority 1 (HYD, BOM, VTZ)."""

from datetime import datetime, timedelta, timezone
from app.extensions import db
from app.models import (
    Aircraft,
    Airport,
    AuditLog,
    Baggage,
    Booking,
    Crew,
    Disruption,
    Flight,
    Gate,
    Passenger,
    User,
)


def seed_demo_data() -> None:
    """Insert initial realistic DEMO DATA if the database is empty."""
    if Airport.query.first() is not None:
        return

    now = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)

    # 1. Supported Airports
    airports = [
        Airport(
            iata_code="HYD",
            icao_code="VOHS",
            name="Rajiv Gandhi International Airport",
            city="Hyderabad",
            latitude=17.2403,
            longitude=78.4294,
            is_primary_hub=True,
        ),
        Airport(
            iata_code="BOM",
            icao_code="VABB",
            name="Chhatrapati Shivaji Maharaj International Airport",
            city="Mumbai",
            latitude=19.0896,
            longitude=72.8656,
            is_primary_hub=True,
        ),
        Airport(
            iata_code="VTZ",
            icao_code="VOVZ",
            name="Visakhapatnam International Airport",
            city="Visakhapatnam",
            latitude=17.7212,
            longitude=83.2245,
            is_primary_hub=True,
        ),
    ]
    db.session.add_all(airports)
    db.session.flush()

    # 2. Demo Aircraft
    aircraft_list = [
        Aircraft(
            registration="VT-ANX1",
            icao24="800101",
            model="Airbus A320neo",
            airline="IndiGo",
            seat_capacity=180,
            status="active",
            data_source="DEMO_DATA",
        ),
        Aircraft(
            registration="VT-ANX2",
            icao24="800102",
            model="Boeing 737 MAX 8",
            airline="Air India Express",
            seat_capacity=176,
            status="active",
            data_source="DEMO_DATA",
        ),
        Aircraft(
            registration="VT-ANX3",
            icao24="800103",
            model="Airbus A321neo",
            airline="Air India",
            seat_capacity=212,
            status="maintenance",
            data_source="DEMO_DATA",
        ),
        Aircraft(
            registration="VT-ANX4",
            icao24="800104",
            model="ATR 72-600",
            airline="IndiGo",
            seat_capacity=74,
            status="active",
            data_source="DEMO_DATA",
        ),
        Aircraft(
            registration="VT-ANX5",
            icao24="800105",
            model="Boeing 787-8",
            airline="Air India",
            seat_capacity=256,
            status="active",
            data_source="DEMO_DATA",
        ),
    ]
    db.session.add_all(aircraft_list)
    db.session.flush()

    # 3. Demo Gates across HYD, BOM, VTZ
    gates = [
        Gate(
            airport_code="HYD",
            gate_number="A12",
            terminal="T1",
            status="occupied",
            aircraft_type_limit="Narrowbody",
            assigned_flight_number="6E-402",
        ),
        Gate(
            airport_code="HYD",
            gate_number="A14",
            terminal="T1",
            status="available",
            aircraft_type_limit="Narrow/Wide",
        ),
        Gate(
            airport_code="HYD",
            gate_number="B04",
            terminal="T1",
            status="conflict",
            aircraft_type_limit="Narrowbody",
            assigned_flight_number="AI-518",
        ),
        Gate(
            airport_code="BOM",
            gate_number="G08",
            terminal="T2",
            status="occupied",
            aircraft_type_limit="Widebody",
            assigned_flight_number="AI-615",
        ),
        Gate(
            airport_code="BOM",
            gate_number="G11",
            terminal="T2",
            status="available",
            aircraft_type_limit="Narrow/Wide",
        ),
        Gate(
            airport_code="BOM",
            gate_number="G15",
            terminal="T2",
            status="maintenance",
            aircraft_type_limit="Narrowbody",
        ),
        Gate(
            airport_code="VTZ",
            gate_number="V02",
            terminal="T1",
            status="occupied",
            aircraft_type_limit="Narrowbody",
            assigned_flight_number="6E-719",
        ),
        Gate(
            airport_code="VTZ",
            gate_number="V05",
            terminal="T1",
            status="available",
            aircraft_type_limit="Narrowbody",
        ),
    ]
    db.session.add_all(gates)
    db.session.flush()

    # 4. Demo Flights
    flights = [
        Flight(
            flight_number="6E-402",
            airline="IndiGo",
            origin_code="HYD",
            destination_code="BOM",
            scheduled_departure=now + timedelta(hours=1),
            estimated_departure=now + timedelta(hours=2, minutes=45),
            scheduled_arrival=now + timedelta(hours=2, minutes=30),
            estimated_arrival=now + timedelta(hours=4, minutes=15),
            status="delayed",
            delay_minutes=105,
            gate_number="A12",
            disruption_reason="Late inbound aircraft and congested Mumbai arrival slot (DEMO)",
            aircraft_id=aircraft_list[0].id,
            data_source="DEMO_DATA",
        ),
        Flight(
            flight_number="AI-518",
            airline="Air India",
            origin_code="HYD",
            destination_code="VTZ",
            scheduled_departure=now + timedelta(hours=2),
            estimated_departure=now + timedelta(hours=2),
            scheduled_arrival=now + timedelta(hours=3, minutes=15),
            estimated_arrival=now + timedelta(hours=3, minutes=15),
            status="cancelled",
            delay_minutes=0,
            gate_number="B04",
            disruption_reason="Unscheduled aircraft hydraulic inspection (DEMO)",
            aircraft_id=aircraft_list[2].id,
            data_source="DEMO_DATA",
        ),
        Flight(
            flight_number="IX-284",
            airline="Air India Express",
            origin_code="BOM",
            destination_code="VTZ",
            scheduled_departure=now - timedelta(hours=1),
            estimated_departure=now - timedelta(minutes=45),
            scheduled_arrival=now + timedelta(hours=1),
            estimated_arrival=now + timedelta(hours=1, minutes=50),
            status="diverted",
            delay_minutes=50,
            gate_number="G11",
            diverted_to="HYD",
            disruption_reason="Coastal crosswind alert at VTZ; diverted to HYD (DEMO)",
            aircraft_id=aircraft_list[1].id,
            data_source="DEMO_DATA",
        ),
        Flight(
            flight_number="6E-719",
            airline="IndiGo",
            origin_code="VTZ",
            destination_code="HYD",
            scheduled_departure=now + timedelta(hours=3),
            estimated_departure=now + timedelta(hours=3),
            scheduled_arrival=now + timedelta(hours=4, minutes=20),
            estimated_arrival=now + timedelta(hours=4, minutes=20),
            status="on_time",
            delay_minutes=0,
            gate_number="V02",
            aircraft_id=aircraft_list[3].id,
            data_source="DEMO_DATA",
        ),
        Flight(
            flight_number="AI-615",
            airline="Air India",
            origin_code="BOM",
            destination_code="HYD",
            scheduled_departure=now + timedelta(hours=1, minutes=30),
            estimated_departure=now + timedelta(hours=1, minutes=30),
            scheduled_arrival=now + timedelta(hours=3),
            estimated_arrival=now + timedelta(hours=3),
            status="on_time",
            delay_minutes=0,
            gate_number="G08",
            aircraft_id=aircraft_list[4].id,
            data_source="DEMO_DATA",
        ),
        Flight(
            flight_number="6E-905",
            airline="IndiGo",
            origin_code="HYD",
            destination_code="VTZ",
            scheduled_departure=now + timedelta(hours=4),
            estimated_departure=now + timedelta(hours=4),
            scheduled_arrival=now + timedelta(hours=5, minutes=15),
            estimated_arrival=now + timedelta(hours=5, minutes=15),
            status="on_time",
            delay_minutes=0,
            gate_number="A14",
            aircraft_id=aircraft_list[0].id,
            data_source="DEMO_DATA",
        ),
    ]
    db.session.add_all(flights)
    db.session.flush()

    # 5. Demo Passengers & Bookings
    passengers = [
        Passenger(
            full_name="Aarav Sharma",
            email="aarav.sharma@demo.aeronexus.local",
            phone="+91-90000-00001",
            loyalty_tier="Platinum",
            special_assistance=None,
            data_source="DEMO_DATA",
        ),
        Passenger(
            full_name="Priya Reddy",
            email="priya.reddy@demo.aeronexus.local",
            phone="+91-90000-00002",
            loyalty_tier="Gold",
            special_assistance="Wheelchair Assistance",
            data_source="DEMO_DATA",
        ),
        Passenger(
            full_name="Rohan Deshmukh",
            email="rohan.deshmukh@demo.aeronexus.local",
            phone="+91-90000-00003",
            loyalty_tier="Silver",
            special_assistance=None,
            data_source="DEMO_DATA",
        ),
        Passenger(
            full_name="Meera Nair",
            email="meera.nair@demo.aeronexus.local",
            phone="+91-90000-00004",
            loyalty_tier="Standard",
            special_assistance="Traveling with Infant",
            data_source="DEMO_DATA",
        ),
    ]
    db.session.add_all(passengers)
    db.session.flush()

    bookings = [
        Booking(
            pnr="AX1024",
            passenger_id=passengers[0].id,
            flight_id=flights[0].id,
            seat_number="4A",
            cabin_class="Business",
            has_connecting_flight=True,
            connecting_flight_number="AI-191",
            booking_status="impacted",
            checked_in=True,
        ),
        Booking(
            pnr="AX2048",
            passenger_id=passengers[1].id,
            flight_id=flights[1].id,
            seat_number="12C",
            cabin_class="Economy",
            has_connecting_flight=False,
            booking_status="impacted",
            checked_in=True,
        ),
        Booking(
            pnr="AX3072",
            passenger_id=passengers[2].id,
            flight_id=flights[2].id,
            seat_number="18F",
            cabin_class="Economy",
            has_connecting_flight=False,
            booking_status="impacted",
            checked_in=True,
        ),
        Booking(
            pnr="AX4096",
            passenger_id=passengers[3].id,
            flight_id=flights[3].id,
            seat_number="7B",
            cabin_class="Economy",
            has_connecting_flight=False,
            booking_status="confirmed",
            checked_in=False,
        ),
    ]
    db.session.add_all(bookings)

    # 6. Demo Baggage
    baggage_items = [
        Baggage(
            tag_number="BAG-HYD-1001",
            flight_id=flights[0].id,
            passenger_id=passengers[0].id,
            weight_kg=18.5,
            status="hold",
            current_location="HYD Sorting Belt 3",
            issue_flag=True,
            notes="Tight international connection at BOM due to 105m delay.",
        ),
        Baggage(
            tag_number="BAG-HYD-1002",
            flight_id=flights[1].id,
            passenger_id=passengers[1].id,
            weight_kg=14.0,
            status="reroute_required",
            current_location="HYD T1 Baggage Hold",
            issue_flag=True,
            notes="Flight AI-518 cancelled; bag must transfer to 6E-905.",
        ),
        Baggage(
            tag_number="BAG-BOM-2001",
            flight_id=flights[2].id,
            passenger_id=passengers[2].id,
            weight_kg=21.0,
            status="hold",
            current_location="In-flight (Diverted to HYD)",
            issue_flag=True,
            notes="Coordinate offload or onward transfer at HYD.",
        ),
        Baggage(
            tag_number="BAG-VTZ-3001",
            flight_id=flights[3].id,
            passenger_id=passengers[3].id,
            weight_kg=12.5,
            status="checked_in",
            current_location="VTZ Departure Counter 4",
            issue_flag=False,
            notes="On schedule.",
        ),
    ]
    db.session.add_all(baggage_items)

    # 7. Demo Crew
    crew_members = [
        Crew(
            employee_id="CRW-101",
            full_name="Capt. Vikram Verma",
            role="Captain",
            base_airport="HYD",
            assigned_flight_id=flights[0].id,
            duty_hours_used=9.5,
            max_duty_hours=11.0,
            status="conflict",
            conflict_note="105m delay puts crew near 11h DGCA FDTL duty cap.",
        ),
        Crew(
            employee_id="CRW-102",
            full_name="FO Ananya Kulkarni",
            role="First Officer",
            base_airport="HYD",
            assigned_flight_id=None,
            duty_hours_used=2.0,
            max_duty_hours=11.0,
            status="standby",
            conflict_note="Available on HYD standby reserve.",
        ),
        Crew(
            employee_id="CRW-103",
            full_name="Capt. Siddharth Rao",
            role="Captain",
            base_airport="HYD",
            assigned_flight_id=None,
            duty_hours_used=1.5,
            max_duty_hours=11.0,
            status="standby",
            conflict_note="Type-rated A320neo standby captain at HYD.",
        ),
        Crew(
            employee_id="CRW-104",
            full_name="Sneha Iyer",
            role="Lead Cabin Crew",
            base_airport="VTZ",
            assigned_flight_id=flights[3].id,
            duty_hours_used=3.5,
            max_duty_hours=12.0,
            status="assigned",
            conflict_note=None,
        ),
    ]
    db.session.add_all(crew_members)

    # 8. Demo Disruptions
    disruptions = [
        Disruption(
            flight_id=flights[0].id,
            disruption_type="delay",
            severity="high",
            description="Flight 6E-402 delayed 105 mins; crew duty limit & BOM connection at risk.",
            status="open",
        ),
        Disruption(
            flight_id=flights[1].id,
            disruption_type="cancellation",
            severity="critical",
            description="Flight AI-518 cancelled due to hydraulic check; passengers need rebooking.",
            status="open",
        ),
        Disruption(
            flight_id=flights[2].id,
            disruption_type="diversion",
            severity="high",
            description="Flight IX-284 diverted from VTZ to HYD due to coastal crosswinds.",
            status="open",
        ),
    ]
    db.session.add_all(disruptions)

    # 9. Demo Users (Admin + Passenger)
    admin_user = User(
        username="admin",
        email="ops.admin@demo.aeronexus.local",
        full_name="AeroNexus Duty Manager",
        role="admin",
        terms_accepted=True,
        email_verified=True,
        verified_at=now,
    )
    admin_user.set_password("Admin@123")

    passenger_user = User(
        username="aarav",
        email="aarav.sharma@demo.aeronexus.local",
        full_name="Aarav Sharma",
        mobile_number="+91-90000-00001",
        role="passenger",
        terms_accepted=True,
        email_verified=True,
        verified_at=now,
    )
    passenger_user.set_password("Passenger@123")
    db.session.add_all([admin_user, passenger_user])

    # 10. Initial Audit Log
    db.session.add(
        AuditLog(
            actor="SYSTEM_SEEDER",
            action="INITIALIZE_DEMO_DATA",
            resource_type="Database",
            resource_id="HYD-BOM-VTZ",
            details="Seeded initial demo airports, flights, gates, passengers, baggage, and crew.",
        )
    )

    db.session.commit()
