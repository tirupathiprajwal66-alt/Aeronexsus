"""Reference catalog of major Indian & international airports and coordinate location resolver."""

import math

WORLD_AIRPORTS = [
    {"iata_code": "HYD", "icao_code": "VOHS", "city": "Hyderabad", "country": "India", "name": "Rajiv Gandhi International Airport", "latitude": 17.2403, "longitude": 78.4294},
    {"iata_code": "BOM", "icao_code": "VABB", "city": "Mumbai", "country": "India", "name": "Chhatrapati Shivaji Maharaj International Airport", "latitude": 19.0896, "longitude": 72.8656},
    {"iata_code": "VTZ", "icao_code": "VOVZ", "city": "Visakhapatnam", "country": "India", "name": "Visakhapatnam International Airport", "latitude": 17.7212, "longitude": 83.2245},
    {"iata_code": "DEL", "icao_code": "VIDP", "city": "New Delhi", "country": "India", "name": "Indira Gandhi International Airport", "latitude": 28.5562, "longitude": 77.1000},
    {"iata_code": "BLR", "icao_code": "VOBL", "city": "Bengaluru", "country": "India", "name": "Kempegowda International Airport", "latitude": 13.1986, "longitude": 77.7066},
    {"iata_code": "MAA", "icao_code": "VOMM", "city": "Chennai", "country": "India", "name": "Chennai International Airport", "latitude": 12.9941, "longitude": 80.1709},
    {"iata_code": "CCU", "icao_code": "VECC", "city": "Kolkata", "country": "India", "name": "Netaji Subhas Chandra Bose International Airport", "latitude": 22.6547, "longitude": 88.4467},
    {"iata_code": "AMD", "icao_code": "VAAH", "city": "Ahmedabad", "country": "India", "name": "Sardar Vallabhbhai Patel International Airport", "latitude": 23.0734, "longitude": 72.6266},
    {"iata_code": "COK", "icao_code": "VOCI", "city": "Kochi", "country": "India", "name": "Cochin International Airport", "latitude": 10.1520, "longitude": 76.4019},
    {"iata_code": "GOI", "icao_code": "VOGO", "city": "Goa", "country": "India", "name": "Goa Dabolim Airport", "latitude": 15.3808, "longitude": 73.8314},
    {"iata_code": "PNQ", "icao_code": "VAPO", "city": "Pune", "country": "India", "name": "Pune Airport", "latitude": 18.5821, "longitude": 73.9197},
    {"iata_code": "DXB", "icao_code": "OMDB", "city": "Dubai", "country": "UAE", "name": "Dubai International Airport", "latitude": 25.2532, "longitude": 55.3657},
    {"iata_code": "DOH", "icao_code": "OTHH", "city": "Doha", "country": "Qatar", "name": "Hamad International Airport", "latitude": 25.2731, "longitude": 51.6081},
    {"iata_code": "SIN", "icao_code": "WSSS", "city": "Singapore", "country": "Singapore", "name": "Singapore Changi Airport", "latitude": 1.3644, "longitude": 103.9915},
    {"iata_code": "BKK", "icao_code": "VTBS", "city": "Bangkok", "country": "Thailand", "name": "Suvarnabhumi Airport", "latitude": 13.6900, "longitude": 100.7501},
    {"iata_code": "KUL", "icao_code": "WMKK", "city": "Kuala Lumpur", "country": "Malaysia", "name": "Kuala Lumpur International Airport", "latitude": 2.7456, "longitude": 101.7099},
    {"iata_code": "LHR", "icao_code": "EGLL", "city": "London", "country": "UK", "name": "London Heathrow Airport", "latitude": 51.4700, "longitude": -0.4543},
    {"iata_code": "FRA", "icao_code": "EDDF", "city": "Frankfurt", "country": "Germany", "name": "Frankfurt Airport", "latitude": 50.0379, "longitude": 8.5622},
    {"iata_code": "CDG", "icao_code": "LFPG", "city": "Paris", "country": "France", "name": "Charles de Gaulle Airport", "latitude": 49.0097, "longitude": 2.5479},
    {"iata_code": "IST", "icao_code": "LTFM", "city": "Istanbul", "country": "Turkey", "name": "Istanbul Airport", "latitude": 41.2753, "longitude": 28.7519},
    {"iata_code": "JFK", "icao_code": "KJFK", "city": "New York", "country": "USA", "name": "John F. Kennedy International Airport", "latitude": 40.6413, "longitude": -73.7781},
    {"iata_code": "SFO", "icao_code": "KSFO", "city": "San Francisco", "country": "USA", "name": "San Francisco International Airport", "latitude": 37.6213, "longitude": -122.3790},
    {"iata_code": "YYZ", "icao_code": "CYYZ", "city": "Toronto", "country": "Canada", "name": "Toronto Pearson International Airport", "latitude": 43.6777, "longitude": -79.6248},
    {"iata_code": "NRT", "icao_code": "RJAA", "city": "Tokyo", "country": "Japan", "name": "Narita International Airport", "latitude": 35.7720, "longitude": 140.3929},
    {"iata_code": "HKG", "icao_code": "VHHH", "city": "Hong Kong", "country": "China", "name": "Hong Kong International Airport", "latitude": 22.3080, "longitude": 113.9185},
    {"iata_code": "SYD", "icao_code": "YSSY", "city": "Sydney", "country": "Australia", "name": "Sydney Kingsford Smith Airport", "latitude": -33.9399, "longitude": 151.1753},
]


def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1 = math.radians(lat1)
    p2 = math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def _compass_direction(lat_from: float, lon_from: float, lat_to: float, lon_to: float) -> str:
    y = math.sin(math.radians(lon_to - lon_from)) * math.cos(math.radians(lat_to))
    x = math.cos(math.radians(lat_from)) * math.sin(math.radians(lat_to)) - (
        math.sin(math.radians(lat_from))
        * math.cos(math.radians(lat_to))
        * math.cos(math.radians(lon_to - lon_from))
    )
    bearing = (math.degrees(math.atan2(y, x)) + 360) % 360
    dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"]
    return dirs[round(bearing / 45) % 8]


def describe_coordinates(lat: float, lon: float, on_ground: bool = False) -> str:
    """Return a clear, human-readable geographic location near known airports."""
    nearest = None
    best_dist = float("inf")
    for ap in WORLD_AIRPORTS:
        d = _haversine_km(lat, lon, ap["latitude"], ap["longitude"])
        if d < best_dist:
            best_dist = d
            nearest = ap

    if nearest and best_dist <= 25:
        if on_ground:
            return f"At {nearest['city']} ({nearest['iata_code']}), {nearest['country']} · On Ground"
        return f"Near {nearest['city']} ({nearest['iata_code']}) · {round(best_dist)} km"

    if nearest and best_dist <= 800:
        direction = _compass_direction(nearest["latitude"], nearest["longitude"], lat, lon)
        return f"{round(best_dist)} km {direction} of {nearest['city']} ({nearest['iata_code']}), {nearest['country']}"

    ns = "N" if lat >= 0 else "S"
    ew = "E" if lon >= 0 else "W"
    return f"International Airspace ({abs(lat):.2f}°{ns}, {abs(lon):.2f}°{ew})"
