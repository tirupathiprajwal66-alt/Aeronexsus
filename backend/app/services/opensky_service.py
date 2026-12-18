"""OpenSky Network aircraft telemetry adapter supporting Global, India, and Corridor scopes."""

from datetime import datetime, timezone
import time
import requests
from flask import current_app
from app.services.airports_catalog import describe_coordinates

AIRSPACE_BOUNDS = {
    "global": None,  # Worldwide ADS-B positions
    "india": {"lamin": 6.5, "lomin": 68.0, "lamax": 35.8, "lomax": 97.5},
    "corridor": {"lamin": 15.0, "lomin": 70.0, "lamax": 21.5, "lomax": 86.0},
}

_CACHE: dict[str, dict] = {}
CACHE_TTL_SECONDS = 45


def _demo_telemetry_fallback(reason: str, scope: str = "global") -> dict:
    """Return clearly labelled DEMO aircraft positions (never marked as live)."""
    now_iso = datetime.now(timezone.utc).isoformat()
    sample = [
        ("800101", "IGO402", "India", 17.85, 76.92, 9750, 225.4, 298.0, False),
        ("800102", "AXB284", "India", 17.42, 78.65, 4120, 178.0, 255.0, False),
        ("800104", "IGO719", "India", 17.61, 81.40, 6400, 135.2, 262.0, False),
        ("800105", "AIC615", "India", 18.45, 75.10, 10300, 241.8, 122.0, False),
        ("800201", "AIC101", "India", 28.48, 77.22, 9100, 238.0, 310.0, False),
        ("800202", "VTI840", "India", 13.35, 77.82, 7200, 212.0, 12.0, False),
        ("896101", "UAE527", "United Arab Emirates", 24.95, 56.40, 11200, 252.0, 292.0, False),
        ("76ce01", "SIA406", "Singapore", 3.10, 101.85, 11500, 248.0, 305.0, False),
        ("406a01", "BAW199", "United Kingdom", 50.85, 1.20, 10900, 245.0, 110.0, False),
        ("a0b101", "DAL402", "United States", 40.72, -73.60, 8400, 230.0, 65.0, False),
    ]

    bounds = AIRSPACE_BOUNDS.get(scope)
    states = []
    for icao24, cs, country, lat, lon, alt, vel, hdg, ground in sample:
        if bounds and not (
            bounds["lamin"] <= lat <= bounds["lamax"]
            and bounds["lomin"] <= lon <= bounds["lomax"]
        ):
            continue
        states.append(
            {
                "icao24": icao24,
                "callsign": cs,
                "origin_country": country,
                "latitude": lat,
                "longitude": lon,
                "baro_altitude_m": alt,
                "velocity_mps": vel,
                "heading_deg": hdg,
                "on_ground": ground,
                "current_location": describe_coordinates(lat, lon, ground),
                "last_contact": now_iso,
                "data_source": "DEMO_TELEMETRY",
            }
        )

    return {
        "source": "DEMO_TELEMETRY",
        "scope": scope,
        "is_live": False,
        "reason": reason,
        "fetched_at": now_iso,
        "aircraft_states": states,
    }


def _select_diverse_states(raw_states: list, max_items: int = 120) -> list:
    """Select airborne aircraft with valid coordinates, prioritizing India + global coverage."""
    india_bounds = AIRSPACE_BOUNDS["india"]
    india_hits = []
    global_hits = []

    for s in raw_states:
        lat = s[6]
        lon = s[5]
        if lat is None or lon is None:
            continue
        if (
            india_bounds["lamin"] <= lat <= india_bounds["lamax"]
            and india_bounds["lomin"] <= lon <= india_bounds["lomax"]
        ):
            india_hits.append(s)
        elif not s[8]:  # airborne worldwide
            global_hits.append(s)

    selected = india_hits[:45]
    remaining_slots = max_items - len(selected)
    if remaining_slots > 0 and global_hits:
        step = max(1, len(global_hits) // remaining_slots)
        selected.extend(global_hits[::step][:remaining_slots])
    return selected[:max_items]


def fetch_opensky_telemetry(force_demo: bool = False, scope: str = "global") -> dict:
    """Fetch live aircraft positions from OpenSky Network or fall back cleanly to DEMO_TELEMETRY."""
    scope = scope if scope in AIRSPACE_BOUNDS else "global"

    if force_demo or current_app.config.get("TESTING"):
        return _demo_telemetry_fallback(
            "Demo mode active; OpenSky live network query skipped.",
            scope=scope,
        )

    now_ts = time.time()
    cached = _CACHE.get(scope)
    if cached and (now_ts - cached["timestamp"] < CACHE_TTL_SECONDS):
        return cached["payload"]

    username = current_app.config.get("OPENSKY_USERNAME")
    password = current_app.config.get("OPENSKY_PASSWORD")
    auth = (username, password) if username and password else None
    bounds = AIRSPACE_BOUNDS[scope]

    try:
        resp = requests.get(
            "https://opensky-network.org/api/states/all",
            params=bounds,
            auth=auth,
            timeout=10,
        )
        resp.raise_for_status()
        raw = resp.json()
        states = raw.get("states") or []

        chosen = (
            _select_diverse_states(states, max_items=120)
            if scope == "global"
            else [s for s in states if s[6] is not None and s[5] is not None][:80]
        )

        parsed = []
        for s in chosen:
            lat = round(float(s[6]), 4)
            lon = round(float(s[5]), 4)
            on_ground = bool(s[8])
            parsed.append(
                {
                    "icao24": s[0],
                    "callsign": (s[1] or "").strip() or s[0].upper(),
                    "origin_country": s[2] or "Unknown",
                    "longitude": lon,
                    "latitude": lat,
                    "baro_altitude_m": round(float(s[7]), 1) if s[7] is not None else None,
                    "velocity_mps": round(float(s[9]), 1) if s[9] is not None else None,
                    "heading_deg": round(float(s[10]), 1) if s[10] is not None else None,
                    "on_ground": on_ground,
                    "current_location": describe_coordinates(lat, lon, on_ground),
                    "last_contact": datetime.fromtimestamp(
                        s[4] or raw.get("time", now_ts), tz=timezone.utc
                    ).isoformat(),
                    "data_source": "OPENSKY_LIVE",
                }
            )

        if not parsed:
            return _demo_telemetry_fallback(
                f"OpenSky returned 0 aircraft with coordinates in '{scope}' scope right now; showing DEMO_TELEMETRY.",
                scope=scope,
            )

        result = {
            "source": "OPENSKY_LIVE",
            "scope": scope,
            "is_live": True,
            "reason": f"Live ADS-B telemetry received from OpenSky Network ({scope} scope, {len(parsed)} aircraft shown).",
            "fetched_at": datetime.now(timezone.utc).isoformat(),
            "aircraft_states": parsed,
        }
        _CACHE[scope] = {"timestamp": now_ts, "payload": result}
        return result
    except Exception as exc:
        return _demo_telemetry_fallback(
            f"OpenSky unavailable ({type(exc).__name__}); using clearly labelled DEMO_TELEMETRY.",
            scope=scope,
        )
