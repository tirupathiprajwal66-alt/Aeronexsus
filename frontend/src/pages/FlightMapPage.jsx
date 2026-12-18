import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Clock,
  Compass,
  Crosshair,
  LocateFixed,
  Navigation,
  Pause,
  Plane,
  Radio,
  RefreshCw,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PageHeader, StatusBadge } from '../components';
import { useAero } from '../hooks/useAeroContext';
import { api } from '../services/api';

const SCOPE_VIEWS = {
  global: { center: [22.0, 45.0], zoom: 3 },
  india: { center: [21.5, 79.0], zoom: 5 },
  corridor: { center: [18.0, 77.8], zoom: 6 },
};

function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatDurationMinutes(totalMinutes) {
  const mins = Math.max(1, Math.round(totalMinutes));
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  if (hrs && rem) return `${hrs}h ${rem}m`;
  if (hrs) return `${hrs}h`;
  return `${rem} min`;
}

function buildAircraftIcon(headingDeg, isLive, isSelected) {
  const angle = Number.isFinite(headingDeg) ? headingDeg : 0;
  const size = isSelected ? 34 : 26;
  const cls = isLive ? 'aircraft-pin aircraft-pin-live' : 'aircraft-pin aircraft-pin-demo';
  const ring = isSelected ? 'outline: 3px solid #22d3ee;' : '';
  return L.divIcon({
    className: '',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<div class="${cls}" style="width:${size}px;height:${size}px;${ring}transform:rotate(${angle}deg);">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z"/>
      </svg>
    </div>`,
  });
}

function buildAirportIcon(iataCode, isPrimary) {
  const style = isPrimary
    ? ''
    : 'background:#1e293b;color:#e2e8f0;border-color:#94a3b8;font-size:10px;padding:1px 6px;';
  return L.divIcon({
    className: '',
    iconSize: [42, 22],
    iconAnchor: [21, 11],
    html: `<div class="airport-pin" style="${style}">${iataCode}</div>`,
  });
}

function buildUserLocationIcon() {
  return L.divIcon({
    className: '',
    iconSize: [18, 18],
    iconAnchor: [9, 9],
    html: '<div class="user-location-pin"></div>',
  });
}

export default function FlightMapPage() {
  const {
    selectedAirport,
    setSelectedAirport,
    autoRefreshSeconds,
    userLocation,
    locationTrail,
    locationStatus,
    locationError,
    startLocationTracking,
    stopLocationTracking,
  } = useAero();

  const [searchParams] = useSearchParams();
  const initialScope = searchParams.get('scope') || 'global';
  const targetFlightNum = (searchParams.get('flight') || '').trim().toUpperCase();
  const targetCallsign = searchParams.get('callsign') || '';
  const targetLat = parseFloat(searchParams.get('lat') || '');
  const targetLon = parseFloat(searchParams.get('lon') || '');
  const initialDest = (searchParams.get('dest') || '').toUpperCase();

  const [airspaceScope, setAirspaceScope] = useState(
    SCOPE_VIEWS[initialScope] ? initialScope : 'global'
  );
  const [snapshot, setSnapshot] = useState(null);
  const [selectedFlight, setSelectedFlight] = useState(null);
  const [selectedAircraft, setSelectedAircraft] = useState(null);
  const [destinationCode, setDestinationCode] = useState(initialDest || 'BOM');
  const [telemetryMode, setTelemetryMode] = useState('auto');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [followMe, setFollowMe] = useState(false);
  const [aircraftFilter, setAircraftFilter] = useState('');
  const [countdown, setCountdown] = useState(autoRefreshSeconds);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);
  const userLayerRef = useRef(null);
  const focusedTargetRef = useRef(false);

  const loadMapSnapshot = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getLiveMonitoring(
        selectedAirport,
        '',
        telemetryMode,
        airspaceScope
      );
      setSnapshot(res);
      setCountdown(autoRefreshSeconds);

      const flightsList = res.flights || [];
      const teleList = res.telemetry || [];

      let matchedFlight = null;
      if (targetFlightNum) {
        matchedFlight = flightsList.find(
          (f) => f.flight_number.toUpperCase() === targetFlightNum
        );
      }
      if (matchedFlight) {
        setSelectedFlight(matchedFlight);
        setDestinationCode(matchedFlight.diverted_to || matchedFlight.destination_code);
      } else {
        setSelectedFlight((prev) =>
          prev ? flightsList.find((f) => f.id === prev.id) || null : null
        );
      }

      setSelectedAircraft((prev) => {
        if (!teleList.length) return null;
        if (matchedFlight?.location_info?.callsign) {
          const hit = teleList.find(
            (t) =>
              t.callsign.toUpperCase() === matchedFlight.location_info.callsign.toUpperCase()
          );
          if (hit) return hit;
        }
        if (targetCallsign && !focusedTargetRef.current) {
          const hit = teleList.find(
            (t) => t.callsign.toUpperCase() === targetCallsign.toUpperCase()
          );
          if (hit) return hit;
        }
        if (prev) {
          const match = teleList.find((t) => t.icao24 === prev.icao24);
          if (match) return match;
        }
        return teleList[0];
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [
    selectedAirport,
    telemetryMode,
    airspaceScope,
    autoRefreshSeconds,
    targetCallsign,
    targetFlightNum,
  ]);

  useEffect(() => {
    loadMapSnapshot();
  }, [loadMapSnapshot]);

  useEffect(() => {
    if (!autoRefresh) return undefined;
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          loadMapSnapshot();
          return autoRefreshSeconds;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [autoRefresh, autoRefreshSeconds, loadMapSnapshot]);

  // Initialize Leaflet + OpenStreetMap once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return undefined;

    const view = SCOPE_VIEWS[airspaceScope] || SCOPE_VIEWS.global;
    const map = L.map(mapContainerRef.current, {
      center: view.center,
      zoom: view.zoom,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    userLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
      userLayerRef.current = null;
    };
  }, []);

  const allAirports = useMemo(
    () => snapshot?.world_airports || snapshot?.airports || [],
    [snapshot?.world_airports, snapshot?.airports]
  );

  const focusOnFlight = useCallback(
    (flight) => {
      if (!flight) return;
      setFollowMe(false);
      setSelectedFlight(flight);
      setDestinationCode(flight.diverted_to || flight.destination_code);

      const teleList = snapshot?.telemetry || [];
      const cleanNum = flight.flight_number.replace(/[^A-Z0-9]/gi, '').toUpperCase();
      const suffix = cleanNum.slice(-3);
      const matchedAc = teleList.find((ac) => {
        const cs = (ac.callsign || '').replace(/\s+/g, '').toUpperCase();
        return cs && (cs === cleanNum || (suffix && cs.endsWith(suffix)));
      });
      if (matchedAc) {
        setSelectedAircraft(matchedAc);
        mapRef.current?.flyTo([matchedAc.latitude, matchedAc.longitude], 7, { duration: 0.7 });
        return;
      }

      const fromAp = allAirports.find((a) => a.iata_code === flight.origin_code);
      const toAp = allAirports.find(
        (a) => a.iata_code === (flight.diverted_to || flight.destination_code)
      );
      if (fromAp && toAp && mapRef.current) {
        mapRef.current.fitBounds(
          [
            [fromAp.latitude, fromAp.longitude],
            [toAp.latitude, toAp.longitude],
          ],
          { padding: [60, 60], maxZoom: 7 }
        );
      } else if (fromAp && mapRef.current) {
        mapRef.current.flyTo([fromAp.latitude, fromAp.longitude], 7, { duration: 0.7 });
      }
    },
    [allAirports, snapshot?.telemetry]
  );

  // Focus specific flight or coordinates when navigated via URL query (?flight= or ?lat=&lon=)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !snapshot || focusedTargetRef.current) return;
    if (targetFlightNum && selectedFlight) {
      focusedTargetRef.current = true;
      focusOnFlight(selectedFlight);
      return;
    }
    if (Number.isFinite(targetLat) && Number.isFinite(targetLon)) {
      focusedTargetRef.current = true;
      map.flyTo([targetLat, targetLon], 7, { duration: 0.7 });
    }
  }, [targetFlightNum, selectedFlight, targetLat, targetLon, snapshot, focusOnFlight]);

  // Re-center when selectedAirport or airspaceScope changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || followMe) return;

    if (selectedAirport) {
      const target = allAirports.find((a) => a.iata_code === selectedAirport);
      if (target) {
        map.flyTo([target.latitude, target.longitude], 7, { duration: 0.7 });
      }
      return;
    }

    if (!focusedTargetRef.current && !targetFlightNum) {
      const view = SCOPE_VIEWS[airspaceScope] || SCOPE_VIEWS.global;
      map.setView(view.center, view.zoom);
    }
  }, [selectedAirport, airspaceScope, allAirports, followMe, targetFlightNum]);

  const matchedDemoRoute = useMemo(() => {
    if (!selectedAircraft || !snapshot?.flights) return null;
    const cs = (selectedAircraft.callsign || '').replace(/\s+/g, '').toUpperCase();
    return snapshot.flights.find((f) => {
      const cleanNum = f.flight_number.replace(/[^A-Z0-9]/gi, '').toUpperCase();
      return cs && (cs.includes(cleanNum.slice(-3)) || cleanNum === cs);
    });
  }, [selectedAircraft, snapshot?.flights]);

  // Auto-sync destination airport selector when a scheduled route matches
  useEffect(() => {
    if (matchedDemoRoute) {
      setDestinationCode(matchedDemoRoute.diverted_to || matchedDemoRoute.destination_code);
    }
  }, [matchedDemoRoute]);

  const destinationEtaInfo = useMemo(() => {
    if (!selectedAircraft) return null;
    const destAp = allAirports.find((a) => a.iata_code === destinationCode);
    if (!destAp) return null;

    const distKm = haversineKm(
      selectedAircraft.latitude,
      selectedAircraft.longitude,
      destAp.latitude,
      destAp.longitude
    );
    const speedKmh =
      selectedAircraft.velocity_mps && selectedAircraft.velocity_mps > 20
        ? selectedAircraft.velocity_mps * 3.6
        : null;

    const minutes = speedKmh ? (distKm / speedKmh) * 60 : null;
    const arrivalClock = minutes
      ? new Date(Date.now() + minutes * 60000).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        })
      : null;

    return {
      airport: destAp,
      distanceKm: Math.round(distKm),
      speedKmh: speedKmh ? Math.round(speedKmh) : null,
      durationText: minutes ? formatDurationMinutes(minutes) : 'Stationary / Speed unavailable',
      arrivalClock,
    };
  }, [selectedAircraft, destinationCode, allAirports]);

  const filteredTelemetry = useMemo(() => {
    const list = snapshot?.telemetry || [];
    const q = aircraftFilter.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (ac) =>
        (ac.callsign || '').toLowerCase().includes(q) ||
        (ac.origin_country || '').toLowerCase().includes(q) ||
        (ac.current_location || '').toLowerCase().includes(q)
    );
  }, [snapshot?.telemetry, aircraftFilter]);

  // Render airports, flight routes, ETA line, and aircraft markers
  useEffect(() => {
    const layerGroup = layerGroupRef.current;
    if (!layerGroup || !snapshot) return;

    layerGroup.clearLayers();

    const primaryCodes = new Set(['HYD', 'BOM', 'VTZ']);
    const airportCoords = {};

    allAirports.forEach((ap) => {
      airportCoords[ap.iata_code] = [ap.latitude, ap.longitude];
      const isPrimary = primaryCodes.has(ap.iata_code);
      const marker = L.marker([ap.latitude, ap.longitude], {
        icon: buildAirportIcon(ap.iata_code, isPrimary),
      });
      marker.bindPopup(
        `<strong>${ap.iata_code} / ${ap.icao_code}</strong><br/>${ap.name}<br/>${ap.city}, ${
          ap.country || 'India'
        } (${ap.latitude.toFixed(3)}, ${ap.longitude.toFixed(3)})`
      );
      marker.addTo(layerGroup);
    });

    // Draw scheduled flight routes (works for ANY airport in world_airports!)
    (snapshot.flights || []).forEach((f) => {
      const from = airportCoords[f.origin_code];
      const to = airportCoords[f.diverted_to || f.destination_code];
      if (!from || !to) return;
      const isFocused = selectedFlight?.id === f.id;
      const color =
        f.status === 'cancelled'
          ? '#ef4444'
          : f.status === 'delayed'
          ? '#f59e0b'
          : f.status === 'diverted'
          ? '#06b6d4'
          : '#22c55e';
      const line = L.polyline([from, to], {
        color,
        weight: isFocused ? 5 : 2.5,
        opacity: isFocused ? 0.98 : 0.65,
        dashArray: f.status === 'cancelled' ? '6 6' : isFocused ? undefined : '4 4',
      });
      line.bindPopup(
        `<strong>${f.flight_number}</strong> (${f.airline})<br/>Route: ${f.origin_code} → ${
          f.destination_code
        }${f.diverted_to ? ` (Diverted: ${f.diverted_to})` : ''}<br/>Time: ${
          f.timing_info?.eta_summary || '-'
        }<br/>Status: ${f.status.toUpperCase()} (${f.data_source})`
      );
      line.on('click', () => focusOnFlight(f));
      line.addTo(layerGroup);
    });

    // Draw dashed cyan projection line from selected aircraft to chosen destination airport
    if (selectedAircraft && destinationEtaInfo?.airport) {
      L.polyline(
        [
          [selectedAircraft.latitude, selectedAircraft.longitude],
          [destinationEtaInfo.airport.latitude, destinationEtaInfo.airport.longitude],
        ],
        {
          color: '#22d3ee',
          weight: 2.5,
          opacity: 0.9,
          dashArray: '8 6',
        }
      ).addTo(layerGroup);
    }

    // Plot all aircraft markers
    filteredTelemetry.forEach((ac) => {
      const isLive = ac.data_source === 'OPENSKY_LIVE';
      const isSelected = selectedAircraft?.icao24 === ac.icao24;
      const marker = L.marker([ac.latitude, ac.longitude], {
        icon: buildAircraftIcon(ac.heading_deg, isLive, isSelected),
      });

      const speedKmh =
        ac.velocity_mps !== null && ac.velocity_mps !== undefined
          ? `${Math.round(ac.velocity_mps * 3.6)} km/h`
          : 'N/A';
      const alt =
        ac.baro_altitude_m !== null && ac.baro_altitude_m !== undefined
          ? `${Math.round(ac.baro_altitude_m)} m`
          : 'N/A';
      const heading =
        ac.heading_deg !== null && ac.heading_deg !== undefined
          ? `${Math.round(ac.heading_deg)}°`
          : 'N/A';

      marker.bindPopup(
        `<strong>${ac.callsign}</strong> (${ac.icao24})<br/>
        <strong>Where:</strong> ${ac.current_location || 'Airborne'}<br/>
        Source: <strong>${ac.data_source}</strong><br/>
        Coords: ${ac.latitude.toFixed(3)}, ${ac.longitude.toFixed(3)}<br/>
        Alt: ${alt} · Speed: ${speedKmh} · Heading: ${heading}`
      );
      marker.on('click', () => setSelectedAircraft(ac));
      marker.addTo(layerGroup);
    });
  }, [
    snapshot,
    allAirports,
    filteredTelemetry,
    selectedAircraft,
    selectedFlight?.id,
    destinationEtaInfo,
    focusOnFlight,
  ]);

  // Render Live Device GPS Pin, Accuracy Ring, and Breadcrumb Trail
  useEffect(() => {
    const userLayer = userLayerRef.current;
    const map = mapRef.current;
    if (!userLayer || !map) return;

    userLayer.clearLayers();
    if (!userLocation) return;

    const coords = [userLocation.latitude, userLocation.longitude];

    if (userLocation.accuracyMeters > 0) {
      L.circle(coords, {
        radius: Math.min(userLocation.accuracyMeters, 5000),
        color: '#2563eb',
        fillColor: '#3b82f6',
        fillOpacity: 0.14,
        weight: 1.5,
      }).addTo(userLayer);
    }

    if (locationTrail.length > 1) {
      L.polyline(locationTrail, {
        color: '#2563eb',
        weight: 3,
        opacity: 0.85,
      }).addTo(userLayer);
    }

    const userMarker = L.marker(coords, { icon: buildUserLocationIcon() });
    userMarker.bindPopup(
      `<strong>Your Live GPS Location</strong><br/>
      Coords: ${userLocation.latitude.toFixed(5)}, ${userLocation.longitude.toFixed(5)}<br/>
      Accuracy: ±${userLocation.accuracyMeters} m`
    );
    userMarker.addTo(userLayer);

    if (followMe) {
      map.flyTo(coords, Math.max(map.getZoom(), 11), { duration: 0.6 });
    }
  }, [userLocation, locationTrail, followMe]);

  const airportDistances = useMemo(() => {
    if (!userLocation || !allAirports.length) return [];
    return allAirports
      .map((ap) => ({
        ...ap,
        distanceKm: Math.round(
          haversineKm(userLocation.latitude, userLocation.longitude, ap.latitude, ap.longitude)
        ),
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, 4);
  }, [userLocation, allAirports]);

  const resetView = () => {
    focusedTargetRef.current = false;
    setFollowMe(false);
    setSelectedAirport('');
    const view = SCOPE_VIEWS[airspaceScope] || SCOPE_VIEWS.global;
    mapRef.current?.setView(view.center, view.zoom);
  };

  const handleToggleTracking = () => {
    if (locationStatus === 'tracking' || locationStatus === 'requesting') {
      setFollowMe(false);
      stopLocationTracking();
    } else {
      setFollowMe(true);
      startLocationTracking();
    }
  };

  const centerOnMe = () => {
    if (!userLocation) {
      setFollowMe(true);
      startLocationTracking();
      return;
    }
    setFollowMe(true);
    mapRef.current?.flyTo([userLocation.latitude, userLocation.longitude], 12, { duration: 0.7 });
  };

  return (
    <div>
      <PageHeader
        title="Global Flight & Live GPS Tracking Map"
        subtitle={`Scope: ${airspaceScope.toUpperCase()} · Last updated: ${
          snapshot?.fetched_at ? new Date(snapshot.fetched_at).toLocaleTimeString() : 'Loading...'
        } · Auto-refresh: ${autoRefresh ? `${countdown}s` : 'Paused'}`}
        badge={locationStatus === 'tracking' ? 'GPS TRACKING ACTIVE' : snapshot?.sources?.telemetry || 'LOADING'}
        actions={
          <>
            <select
              className="select"
              style={{ width: 'auto' }}
              value={airspaceScope}
              onChange={(e) => {
                focusedTargetRef.current = false;
                setFollowMe(false);
                setAirspaceScope(e.target.value);
              }}
              aria-label="Airspace Scope"
            >
              <option value="global">All Global Flights</option>
              <option value="india">All India Airspace</option>
              <option value="corridor">HYD–BOM–VTZ Corridor</option>
            </select>
            <button
              className={`btn ${locationStatus === 'tracking' ? 'btn-cyan' : 'btn-primary'}`}
              onClick={handleToggleTracking}
            >
              <Navigation size={15} />
              {locationStatus === 'tracking'
                ? 'Stop Live Location'
                : locationStatus === 'requesting'
                ? 'Requesting GPS...'
                : 'Enable Live Location'}
            </button>
            <button className="btn" onClick={centerOnMe}>
              <Crosshair size={15} /> My Location
            </button>
            <select
              className="select"
              style={{ width: 'auto' }}
              value={telemetryMode}
              onChange={(e) => setTelemetryMode(e.target.value)}
              aria-label="Map Telemetry Mode"
            >
              <option value="auto">Auto (Try OpenSky Live)</option>
              <option value="demo">Demo Telemetry Only</option>
            </select>
            <button className="btn" onClick={() => setAutoRefresh((p) => !p)}>
              {autoRefresh ? <Pause size={15} /> : <Plane size={15} />}
              {autoRefresh ? 'Pause' : 'Resume'}
            </button>
            <button className="btn" onClick={resetView}>
              <LocateFixed size={15} /> Reset View
            </button>
            <button className="btn" onClick={loadMapSnapshot} disabled={loading}>
              <RefreshCw size={15} /> Refresh
            </button>
          </>
        }
      />

      {locationError && <div className="alert alert-error">{locationError}</div>}

      {snapshot && (
        <div className="alert alert-info">
          <div>
            <strong>Map Legend:</strong>{' '}
            <span className="badge badge-ok" style={{ marginRight: '6px' }}>
              GREEN = OPENSKY_LIVE
            </span>
            <span className="badge badge-delayed" style={{ marginRight: '6px' }}>
              AMBER = DEMO_TELEMETRY
            </span>
            <span
              className="badge"
              style={{ background: '#dbeafe', color: '#1d4ed8', marginRight: '8px' }}
            >
              BLUE PULSE = YOUR LIVE GPS
            </span>
            <span>{snapshot.telemetry_note}</span>
          </div>
        </div>
      )}

      {error && <div className="alert alert-error">{error}</div>}

      {/* Quick Monitored Flights Selector + Selected Flight Tracking & Full Details */}
      {(snapshot?.flights || []).length > 0 && (
        <div className="card" style={{ marginBottom: '16px' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '8px',
              marginBottom: '10px',
            }}
          >
            <strong>Click Any Flight to Track &amp; View Details:</strong>
            {selectedFlight && (
              <button
                className="btn btn-sm"
                onClick={() => focusOnFlight(selectedFlight)}
              >
                <LocateFixed size={13} /> Focus {selectedFlight.flight_number} on Map
              </button>
            )}
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: selectedFlight ? '14px' : '0' }}>
            {snapshot.flights.map((f) => (
              <button
                key={f.id}
                className={`btn btn-sm ${selectedFlight?.id === f.id ? 'btn-primary' : ''}`}
                onClick={() => focusOnFlight(f)}
              >
                <strong>{f.flight_number}</strong> ({f.origin_code}→{f.destination_code}){' '}
                <StatusBadge status={f.status} />
              </button>
            ))}
          </div>

          {selectedFlight && (
            <div
              style={{
                padding: '14px',
                borderRadius: '12px',
                background: 'var(--bg-surface-alt)',
                border: '1px solid rgba(6, 182, 212, 0.45)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '10px',
                  marginBottom: '10px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <h3 style={{ margin: 0, fontSize: '18px' }}>
                    {selectedFlight.flight_number} — {selectedFlight.airline}
                  </h3>
                  <StatusBadge status={selectedFlight.status} />
                  {selectedFlight.delay_minutes > 0 && (
                    <span className="badge badge-delayed">
                      +{selectedFlight.delay_minutes} min delay
                    </span>
                  )}
                </div>
                <span className="badge badge-cyan">{selectedFlight.data_source}</span>
              </div>

              <div className="grid-3" style={{ fontSize: '13.5px' }}>
                <div>
                  <div>
                    <strong>Route:</strong> {selectedFlight.origin_code} →{' '}
                    {selectedFlight.destination_code}
                    {selectedFlight.diverted_to && ` (Diverted to ${selectedFlight.diverted_to})`}
                  </div>
                  <div>
                    <strong>Gate:</strong> {selectedFlight.gate_number || 'Unassigned'}
                  </div>
                  <div>
                    <strong>Aircraft:</strong>{' '}
                    {selectedFlight.aircraft
                      ? `${selectedFlight.aircraft.model} (${selectedFlight.aircraft.registration})`
                      : 'Scheduled Fleet (Demo)'}
                  </div>
                </div>

                <div>
                  <div>
                    <strong>Departure (Sched / Est):</strong>{' '}
                    {new Date(selectedFlight.scheduled_departure).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}{' '}
                    /{' '}
                    {new Date(selectedFlight.estimated_departure).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                  <div>
                    <strong>Arrival (Sched / Est):</strong>{' '}
                    {new Date(selectedFlight.scheduled_arrival).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}{' '}
                    /{' '}
                    {new Date(selectedFlight.estimated_arrival).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                  <div>
                    <strong>Total Flight Time:</strong>{' '}
                    {selectedFlight.timing_info?.estimated_duration_text || '-'}
                  </div>
                </div>

                <div>
                  <div>
                    <strong>Current Location:</strong>{' '}
                    {selectedFlight.location_info?.location_text || '-'}
                  </div>
                  <div>
                    <strong>Time to Destination:</strong>{' '}
                    <span style={{ color: 'var(--cyan-600)', fontWeight: 700 }}>
                      {selectedFlight.timing_info?.eta_summary || '-'}
                    </span>
                  </div>
                  {selectedFlight.disruption_reason && (
                    <div style={{ color: '#dc2626', marginTop: '4px', fontSize: '12.5px' }}>
                      <strong>Reason:</strong> {selectedFlight.disruption_reason}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {userLocation && (
        <div className="card" style={{ marginBottom: '16px' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '10px',
              marginBottom: '10px',
            }}
          >
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <Navigation size={16} color="#2563eb" /> Live Device Location Tracking
            </strong>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px' }}>
              <input
                type="checkbox"
                checked={followMe}
                onChange={(e) => setFollowMe(e.target.checked)}
              />
              Auto-Follow My Position
            </label>
          </div>
          <div className="grid-3" style={{ fontSize: '13px' }}>
            <div>
              <div>
                <strong>Coordinates:</strong> {userLocation.latitude.toFixed(5)}°,{' '}
                {userLocation.longitude.toFixed(5)}°
              </div>
              <div style={{ color: 'var(--text-muted)' }}>
                Accuracy: ±{userLocation.accuracyMeters} m · Trail points: {locationTrail.length}
              </div>
            </div>
            <div>
              <div>
                <strong>Speed:</strong>{' '}
                {userLocation.speedMps !== null && userLocation.speedMps !== undefined
                  ? `${Math.round(userLocation.speedMps * 3.6)} km/h`
                  : 'Stationary / N/A'}
              </div>
              <div style={{ color: 'var(--text-muted)' }}>
                Heading:{' '}
                {userLocation.heading !== null && userLocation.heading !== undefined
                  ? `${Math.round(userLocation.heading)}°`
                  : 'N/A'}
              </div>
            </div>
            <div>
              <strong>Nearest Airports to You:</strong>
              <div style={{ color: 'var(--text-secondary)' }}>
                {airportDistances.map((ap) => `${ap.iata_code}: ${ap.distanceKm} km`).join(' · ')}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid-2" style={{ gridTemplateColumns: 'minmax(0, 2fr) minmax(300px, 1fr)' }}>
        <div className="card" style={{ padding: '10px' }}>
          <div
            ref={mapContainerRef}
            style={{ width: '100%', height: '540px', minHeight: '400px' }}
          />
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Compass size={18} color="#06b6d4" /> Flight Location &amp; ETA
            </h3>
            <span className="badge badge-cyan">{filteredTelemetry.length} shown</span>
          </div>

          {selectedAircraft ? (
            <div
              style={{
                padding: '14px',
                borderRadius: '10px',
                background: 'var(--bg-surface-alt)',
                border: '1px solid var(--border-color)',
                display: 'grid',
                gap: '6px',
                fontSize: '13.5px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: '16px' }}>{selectedAircraft.callsign}</strong>
                <span
                  className={`badge ${
                    selectedAircraft.data_source === 'OPENSKY_LIVE' ? 'badge-ok' : 'badge-delayed'
                  }`}
                >
                  {selectedAircraft.data_source}
                </span>
              </div>

              <div
                style={{
                  padding: '8px 10px',
                  borderRadius: '8px',
                  background: 'rgba(6, 182, 212, 0.12)',
                  border: '1px solid rgba(6, 182, 212, 0.35)',
                  fontWeight: 600,
                }}
              >
                Where now: {selectedAircraft.current_location || 'Airborne'}
              </div>

              <div>ICAO24: <code>{selectedAircraft.icao24}</code> · {selectedAircraft.origin_country}</div>
              <div>
                Coords: {Number(selectedAircraft.latitude).toFixed(4)}°,{' '}
                {Number(selectedAircraft.longitude).toFixed(4)}°
              </div>
              <div>
                Altitude:{' '}
                {selectedAircraft.baro_altitude_m !== null
                  ? `${Math.round(selectedAircraft.baro_altitude_m)} m`
                  : 'N/A'}{' '}
                · Speed:{' '}
                {selectedAircraft.velocity_mps !== null
                  ? `${Math.round(selectedAircraft.velocity_mps * 3.6)} km/h`
                  : 'N/A'}
              </div>
              <div>
                Heading:{' '}
                {selectedAircraft.heading_deg !== null
                  ? `${Math.round(selectedAircraft.heading_deg)}°`
                  : 'N/A'}{' '}
                · {selectedAircraft.on_ground ? 'On Ground' : 'Airborne'}
              </div>

              {/* Destination Travel Time Calculator */}
              <div
                style={{
                  marginTop: '6px',
                  paddingTop: '10px',
                  borderTop: '1px solid var(--border-color)',
                  display: 'grid',
                  gap: '6px',
                }}
              >
                <label style={{ fontSize: '12px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Clock size={14} color="#06b6d4" /> Time to Reach Destination:
                </label>
                <select
                  className="select"
                  style={{ padding: '6px 10px', fontSize: '12.5px' }}
                  value={destinationCode}
                  onChange={(e) => setDestinationCode(e.target.value)}
                >
                  {allAirports.map((ap) => (
                    <option key={ap.iata_code} value={ap.iata_code}>
                      {ap.iata_code} — {ap.city} ({ap.country || 'India'})
                    </option>
                  ))}
                </select>
                {destinationEtaInfo && (
                  <div style={{ fontSize: '13px' }}>
                    <div>
                      <strong>Distance:</strong> {destinationEtaInfo.distanceKm} km to{' '}
                      {destinationEtaInfo.airport.iata_code}
                    </div>
                    <div>
                      <strong>Estimated Time:</strong>{' '}
                      <span style={{ color: 'var(--cyan-600)', fontWeight: 800 }}>
                        {destinationEtaInfo.durationText}
                      </span>
                      {destinationEtaInfo.arrivalClock && ` (Est. arrival ~${destinationEtaInfo.arrivalClock})`}
                    </div>
                  </div>
                )}
              </div>

              {matchedDemoRoute && (
                <div
                  style={{
                    marginTop: '4px',
                    paddingTop: '8px',
                    borderTop: '1px solid var(--border-color)',
                    fontSize: '12.5px',
                  }}
                >
                  <strong>Matched Schedule ({matchedDemoRoute.data_source}):</strong>{' '}
                  {matchedDemoRoute.flight_number} ({matchedDemoRoute.origin_code} →{' '}
                  {matchedDemoRoute.destination_code}){' '}
                  <StatusBadge status={matchedDemoRoute.status} />
                  <div style={{ marginTop: '3px', color: 'var(--text-secondary)' }}>
                    {matchedDemoRoute.timing_info?.eta_summary}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p style={{ color: 'var(--text-muted)', fontSize: '13.5px' }}>
              Click any aircraft marker on the map or pick one below to see its live location &amp; ETA.
            </p>
          )}

          <input
            className="input"
            placeholder="Search flight callsign, country, location..."
            value={aircraftFilter}
            onChange={(e) => setAircraftFilter(e.target.value)}
            style={{ fontSize: '12.5px', padding: '7px 10px' }}
          />

          <div style={{ display: 'grid', gap: '6px', maxHeight: '210px', overflowY: 'auto' }}>
            {filteredTelemetry.map((ac) => (
              <button
                key={ac.icao24}
                className={`btn btn-sm ${
                  selectedAircraft?.icao24 === ac.icao24 ? 'btn-primary' : ''
                }`}
                style={{ justifyContent: 'space-between', textAlign: 'left' }}
                onClick={() => {
                  setFollowMe(false);
                  setSelectedAircraft(ac);
                  mapRef.current?.flyTo([ac.latitude, ac.longitude], 7, { duration: 0.5 });
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <Radio size={13} /> <strong>{ac.callsign}</strong>
                </span>
                <span style={{ fontSize: '11px', opacity: 0.85, maxWidth: '170px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {ac.current_location}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
