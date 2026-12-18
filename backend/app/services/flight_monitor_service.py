"""Unified live flight monitoring service combining schedule, telemetry, weather, and ETA."""

from datetime import datetime, timezone
from flask import current_app
from sqlalchemy import or_
from app.models import Airport, Flight
from app.services.airports_catalog import WORLD_AIRPORTS, _haversine_km
from app.services.opensky_service import fetch_opensky_telemetry
from app.services.weather_service import fetch_airport_weather

_AIRPORT_MAP = {ap["iata_code"]: ap for ap in WORLD_AIRPORTS}


def _format_minutes(total_minutes: int) -> str:
    mins = max(0, int(round(total_minutes)))
    hours, rem = divmod(mins, 60)
    if hours and rem:
        return f"{hours}h {rem}m"
    if hours:
        return f"{hours}h"
    return f"{rem}m"


def _parse_utc(iso_str: str) -> datetime:
    dt = datetime.fromisoformat(iso_str)
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def _derive_flight_location_and_timing(
    flight_dict: dict, telemetry_list: list[dict]
) -> tuple[dict, dict]:
    """Match flight with verified telemetry if present and calculate destination duration & ETA."""
    clean_num = flight_dict["flight_number"].replace("-", "").replace(" ", "").upper()
    suffix = clean_num[-3:] if len(clean_num) >= 3 else clean_num

    matched_ac = None
    for ac in telemetry_list:
        cs = (ac.get("callsign") or "").replace(" ", "").upper()
        if cs and (cs == clean_num or (suffix and cs.endswith(suffix))):
            matched_ac = ac
            break

    status = flight_dict.get("status", "on_time")
    gate = flight_dict.get("gate_number")
    origin = flight_dict.get("origin_code")
    dest = flight_dict.get("diverted_to") or flight_dict.get("destination_code")
    diverted_to = flight_dict.get("diverted_to")

    if matched_ac:
        location_info = {
            "location_text": matched_ac["current_location"],
            "latitude": matched_ac["latitude"],
            "longitude": matched_ac["longitude"],
            "callsign": matched_ac["callsign"],
            "location_source": matched_ac["data_source"],
        }
    else:
        if status == "diverted" and diverted_to:
            text = f"Diverted to {diverted_to} (Original: {origin} -> {flight_dict.get('destination_code')})"
        elif status == "cancelled":
            text = f"Grounded at {origin}" + (f" (Gate {gate})" if gate else "")
        elif gate:
            text = f"At {origin} Gate {gate} -> {dest}"
        else:
            text = f"Route {origin} -> {dest} (no live ADS-B match)"
        location_info = {
            "location_text": text,
            "latitude": None,
            "longitude": None,
            "callsign": None,
            "location_source": "SCHEDULE_INFO",
        }

    # Duration & ETA calculation from verified timestamps + live telemetry distance/speed
    sched_dep = _parse_utc(flight_dict["scheduled_departure"])
    sched_arr = _parse_utc(flight_dict["scheduled_arrival"])
    est_dep = _parse_utc(flight_dict["estimated_departure"])
    est_arr = _parse_utc(flight_dict["estimated_arrival"])
    now = datetime.now(timezone.utc)

    sched_dur_min = max(1, round((sched_arr - sched_dep).total_seconds() / 60))
    est_dur_min = max(1, round((est_arr - est_dep).total_seconds() / 60))

    distance_remaining_km = None
    time_to_destination_min = None
    eta_text = "Cancelled" if status == "cancelled" else f"Est. {_format_minutes(est_dur_min)} flight"

    dest_ap = _AIRPORT_MAP.get(dest)
    if (
        status != "cancelled"
        and matched_ac
        and dest_ap
        and matched_ac.get("velocity_mps")
        and matched_ac["velocity_mps"] > 30
    ):
        distance_remaining_km = round(
            _haversine_km(
                matched_ac["latitude"],
                matched_ac["longitude"],
                dest_ap["latitude"],
                dest_ap["longitude"],
            ),
            1,
        )
        speed_kmh = matched_ac["velocity_mps"] * 3.6
        time_to_destination_min = max(1, round((distance_remaining_km / speed_kmh) * 60))
        eta_text = (
            f"{_format_minutes(time_to_destination_min)} to {dest} "
            f"({round(distance_remaining_km)} km left)"
        )
    elif status != "cancelled":
        mins_until_arrival = round((est_arr - now).total_seconds() / 60)
        if mins_until_arrival > 0:
            time_to_destination_min = mins_until_arrival
            eta_text = f"{_format_minutes(mins_until_arrival)} until est. arrival at {dest}"
        else:
            time_to_destination_min = 0
            eta_text = f"Reached / Past est. arrival at {dest}"

    timing_info = {
        "scheduled_duration_minutes": sched_dur_min,
        "scheduled_duration_text": _format_minutes(sched_dur_min),
        "estimated_duration_minutes": est_dur_min,
        "estimated_duration_text": _format_minutes(est_dur_min),
        "distance_remaining_km": distance_remaining_km,
        "time_to_destination_minutes": time_to_destination_min,
        "eta_summary": eta_text,
    }

    return location_info, timing_info


def get_live_monitoring_snapshot(
    airport_code: str = "",
    status_filter: str = "",
    force_demo: bool = False,
    scope: str = "global",
) -> dict:
    """Aggregate commercial schedules, OpenSky telemetry, weather, location & destination ETA."""
    airport_code = airport_code.strip().upper()
    status_filter = status_filter.strip().lower()

    airports = [a.to_dict() for a in Airport.query.order_by(Airport.iata_code.asc()).all()]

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
    telemetry_data = fetch_opensky_telemetry(force_demo=force_demo, scope=scope)
    weather_data = fetch_airport_weather(airport_filter=airport_code, force_demo=force_demo)

    telemetry_list = telemetry_data["aircraft_states"]
    flight_dicts = []
    for f in flights:
        fd = f.to_dict()
        loc_info, timing_info = _derive_flight_location_and_timing(fd, telemetry_list)
        fd["location_info"] = loc_info
        fd["timing_info"] = timing_info
        flight_dicts.append(fd)

    delayed = [f for f in flight_dicts if f["status"] == "delayed"]
    cancelled = [f for f in flight_dicts if f["status"] == "cancelled"]
    diverted = [f for f in flight_dicts if f["status"] == "diverted"]

    schedule_source = (
        "AVIATIONSTACK_CONFIGURED"
        if current_app.config.get("AVIATIONSTACK_API_KEY") and not force_demo
        else "DEMO_DATA"
    )

    return {
        "fetched_at": datetime.now(timezone.utc).isoformat(),
        "airport_filter": airport_code or "ALL",
        "scope": telemetry_data.get("scope", scope),
        "sources": {
            "schedule": schedule_source,
            "telemetry": telemetry_data["source"],
            "weather": weather_data["source"],
        },
        "telemetry_note": (
            "OpenSky Network provides ADS-B aircraft telemetry only (not airline schedules or passenger bookings). "
            + telemetry_data["reason"]
        ),
        "disruption_summary": {
            "delayed_count": len(delayed),
            "cancelled_count": len(cancelled),
            "diverted_count": len(diverted),
            "delayed_flights": delayed,
            "cancelled_flights": cancelled,
            "diverted_flights": diverted,
        },
        "airports": airports,
        "world_airports": WORLD_AIRPORTS,
        "flights": flight_dicts,
        "telemetry": telemetry_list,
        "weather": weather_data["airports"],
    }
