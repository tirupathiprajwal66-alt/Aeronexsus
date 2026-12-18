"""Airport weather adapter for HYD, BOM, and VTZ with honest DEMO fallback."""

from datetime import datetime, timezone
import requests
from flask import current_app
from app.models import Airport

DEMO_WEATHER = {
    "HYD": {
        "condition": "Partly Cloudy",
        "temp_c": 29.0,
        "wind_knots": 9,
        "visibility_km": 10.0,
        "advisory": "Normal operations",
        "severity": "low",
    },
    "BOM": {
        "condition": "Haze / Busy Arrival Flow",
        "temp_c": 31.0,
        "wind_knots": 14,
        "visibility_km": 6.5,
        "advisory": "Arrival spacing advisory active",
        "severity": "medium",
    },
    "VTZ": {
        "condition": "Strong Coastal Crosswinds",
        "temp_c": 27.5,
        "wind_knots": 26,
        "visibility_km": 4.2,
        "advisory": "Crosswind gust alert — diversion risk",
        "severity": "high",
    },
}


def fetch_airport_weather(airport_filter: str = "", force_demo: bool = False) -> dict:
    """Fetch live OpenWeather data when configured, otherwise return DEMO_DATA."""
    api_key = current_app.config.get("OPENWEATHER_API_KEY")
    use_live = bool(api_key) and not force_demo and not current_app.config.get("TESTING")

    airports = Airport.query.order_by(Airport.iata_code.asc()).all()
    if airport_filter:
        airports = [a for a in airports if a.iata_code == airport_filter.upper()]

    weather_cards = []
    source_used = "DEMO_DATA"

    for ap in airports:
        if use_live:
            try:
                resp = requests.get(
                    "https://api.openweathermap.org/data/2.5/weather",
                    params={
                        "lat": ap.latitude,
                        "lon": ap.longitude,
                        "appid": api_key,
                        "units": "metric",
                    },
                    timeout=5,
                )
                resp.raise_for_status()
                data = resp.json()
                wind_ms = float((data.get("wind") or {}).get("speed") or 0.0)
                wind_knots = round(wind_ms * 1.94384, 1)
                vis_km = round(float(data.get("visibility", 10000)) / 1000.0, 1)
                cond = (data.get("weather") or [{}])[0].get("description", "Clear").title()
                severity = "high" if wind_knots >= 22 or vis_km < 3 else ("medium" if wind_knots >= 15 else "low")
                source_used = "OPENWEATHER_LIVE"
                weather_cards.append(
                    {
                        "airport_code": ap.iata_code,
                        "city": ap.city,
                        "condition": cond,
                        "temp_c": round(float((data.get("main") or {}).get("temp") or 28.0), 1),
                        "wind_knots": wind_knots,
                        "visibility_km": vis_km,
                        "advisory": "Live METAR/OpenWeather conditions",
                        "severity": severity,
                        "data_source": "OPENWEATHER_LIVE",
                    }
                )
                continue
            except Exception:
                pass

        demo = DEMO_WEATHER.get(
            ap.iata_code,
            {
                "condition": "Clear",
                "temp_c": 28.0,
                "wind_knots": 8,
                "visibility_km": 10.0,
                "advisory": "Normal operations",
                "severity": "low",
            },
        )
        weather_cards.append(
            {
                "airport_code": ap.iata_code,
                "city": ap.city,
                **demo,
                "data_source": "DEMO_DATA",
            }
        )

    return {
        "source": source_used,
        "fetched_at": datetime.now(timezone.utc).isoformat(),
        "airports": weather_cards,
    }
