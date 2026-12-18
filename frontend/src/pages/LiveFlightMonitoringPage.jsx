import { MapPin, Pause, Plane, Radio, RefreshCw, Wind } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DataTable, PageHeader, StatusBadge } from '../components';
import { useAero } from '../hooks/useAeroContext';
import { api } from '../services/api';

export default function LiveFlightMonitoringPage() {
  const { selectedAirport, autoRefreshSeconds } = useAero();
  const navigate = useNavigate();
  const [snapshot, setSnapshot] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [telemetryMode, setTelemetryMode] = useState('auto');
  const [airspaceScope, setAirspaceScope] = useState('global');
  const [countdown, setCountdown] = useState(autoRefreshSeconds);

  const fetchMonitoring = useCallback(async () => {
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
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [selectedAirport, telemetryMode, airspaceScope, autoRefreshSeconds]);

  useEffect(() => {
    fetchMonitoring();
  }, [fetchMonitoring]);

  useEffect(() => {
    if (!autoRefresh) return undefined;
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          fetchMonitoring();
          return autoRefreshSeconds;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [autoRefresh, autoRefreshSeconds, fetchMonitoring]);

  const formatTime = (iso) =>
    iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '-';

  const openFlightTracking = (flight) => {
    navigate(
      `/map?flight=${encodeURIComponent(flight.flight_number)}&scope=${airspaceScope}`
    );
  };

  const openOnMap = (ac) => {
    navigate(
      `/map?callsign=${encodeURIComponent(ac.callsign)}&lat=${ac.latitude}&lon=${ac.longitude}&scope=${airspaceScope}`
    );
  };

  const flights = snapshot?.flights || [];
  const telemetry = snapshot?.telemetry || [];
  const weather = snapshot?.weather || [];
  const disruptions = snapshot?.disruption_summary || {
    delayed_count: 0,
    cancelled_count: 0,
    diverted_count: 0,
  };

  const flightColumns = [
    { key: 'flight_number', label: 'Flight', render: (r) => <strong>{r.flight_number}</strong> },
    { key: 'airline', label: 'Airline' },
    {
      key: 'origin_code',
      label: 'Route',
      render: (r) => (
        <span>
          {r.origin_code} → {r.destination_code}
          {r.diverted_to ? ` (Diverted: ${r.diverted_to})` : ''}
        </span>
      ),
      searchValue: (r) => `${r.origin_code} ${r.destination_code} ${r.diverted_to || ''}`,
    },
    {
      key: 'current_location',
      label: 'Flight Location',
      render: (r) => (
        <div>
          <div>{r.location_info?.location_text || '-'}</div>
          <button
            className="btn btn-sm"
            style={{ marginTop: '4px', padding: '2px 8px', fontSize: '11.5px' }}
            onClick={() => openFlightTracking(r)}
          >
            <MapPin size={12} /> Track &amp; Details
          </button>
        </div>
      ),
      searchValue: (r) => r.location_info?.location_text || '',
    },
    {
      key: 'eta_summary',
      label: 'Time to Destination',
      render: (r) => (
        <div>
          <strong>{r.timing_info?.eta_summary || '-'}</strong>
          <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
            Total flight time: {r.timing_info?.estimated_duration_text || '-'}
          </div>
        </div>
      ),
      sortValue: (r) => r.timing_info?.time_to_destination_minutes ?? 99999,
    },
    {
      key: 'scheduled_departure',
      label: 'Dep (Sched / Est)',
      render: (r) => `${formatTime(r.scheduled_departure)} / ${formatTime(r.estimated_departure)}`,
    },
    {
      key: 'scheduled_arrival',
      label: 'Arr (Sched / Est)',
      render: (r) => `${formatTime(r.scheduled_arrival)} / ${formatTime(r.estimated_arrival)}`,
    },
    { key: 'gate_number', label: 'Gate', render: (r) => r.gate_number || '-' },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
  ];

  const telemetryColumns = [
    { key: 'callsign', label: 'Callsign', render: (r) => <strong>{r.callsign}</strong> },
    { key: 'origin_country', label: 'Country' },
    {
      key: 'current_location',
      label: 'Where the Flight Is',
      render: (r) => <strong>{r.current_location || '-'}</strong>,
    },
    {
      key: 'latitude',
      label: 'Coordinates',
      render: (r) => `${Number(r.latitude).toFixed(3)}, ${Number(r.longitude).toFixed(3)}`,
    },
    {
      key: 'baro_altitude_m',
      label: 'Altitude',
      render: (r) => (r.baro_altitude_m !== null ? `${Math.round(r.baro_altitude_m)} m` : '-'),
    },
    {
      key: 'velocity_mps',
      label: 'Speed',
      render: (r) =>
        r.velocity_mps !== null ? `${Math.round(r.velocity_mps * 3.6)} km/h` : '-',
    },
    {
      key: 'data_source',
      label: 'Source',
      render: (r) => (
        <span className={`badge ${r.data_source === 'OPENSKY_LIVE' ? 'badge-ok' : 'badge-cyan'}`}>
          {r.data_source}
        </span>
      ),
    },
    {
      key: 'locate',
      label: 'Map',
      sortable: false,
      render: (r) => (
        <button className="btn btn-sm btn-primary" onClick={() => openOnMap(r)}>
          <MapPin size={13} /> Locate
        </button>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Live Flight Monitoring"
        subtitle={`Scope: ${airspaceScope.toUpperCase()} · Last updated: ${
          snapshot?.fetched_at ? new Date(snapshot.fetched_at).toLocaleTimeString() : 'Loading...'
        } · Auto-refresh: ${autoRefresh ? `every ${countdown}s` : 'Paused'}`}
        badge={snapshot?.sources?.telemetry || 'LOADING'}
        actions={
          <>
            <select
              className="select"
              style={{ width: 'auto' }}
              value={airspaceScope}
              onChange={(e) => setAirspaceScope(e.target.value)}
              aria-label="Airspace Scope"
            >
              <option value="global">All Global Flights</option>
              <option value="india">All India Airspace</option>
              <option value="corridor">HYD–BOM–VTZ Corridor</option>
            </select>
            <select
              className="select"
              style={{ width: 'auto' }}
              value={telemetryMode}
              onChange={(e) => setTelemetryMode(e.target.value)}
              aria-label="Telemetry Source Mode"
            >
              <option value="auto">Auto (Try OpenSky Live)</option>
              <option value="demo">Demo Telemetry Only</option>
            </select>
            <button className="btn" onClick={() => setAutoRefresh((p) => !p)}>
              {autoRefresh ? <Pause size={15} /> : <Plane size={15} />}
              {autoRefresh ? 'Pause' : 'Resume'}
            </button>
            <button className="btn btn-primary" onClick={fetchMonitoring} disabled={loading}>
              <RefreshCw size={15} /> Refresh
            </button>
          </>
        }
      />

      {snapshot && (
        <div className="alert alert-info">
          <div>
            <strong>Adapter Sources:</strong> Schedule = <code>{snapshot.sources.schedule}</code> ·
            Telemetry = <code>{snapshot.sources.telemetry}</code> ({telemetry.length} aircraft) · Weather ={' '}
            <code>{snapshot.sources.weather}</code>
            <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
              {snapshot.telemetry_note}
            </div>
          </div>
        </div>
      )}

      {error && <div className="alert alert-error">{error}</div>}

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Identified Delays</div>
          <div className="kpi-value" style={{ color: '#d97706' }}>
            {disruptions.delayed_count}
          </div>
          <div className="kpi-hint">Flights behind schedule</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Identified Cancellations</div>
          <div className="kpi-value" style={{ color: '#dc2626' }}>
            {disruptions.cancelled_count}
          </div>
          <div className="kpi-hint">Requires passenger rebooking</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Identified Diversions</div>
          <div className="kpi-value" style={{ color: '#0891b2' }}>
            {disruptions.diverted_count}
          </div>
          <div className="kpi-hint">Rerouted due to weather/ops</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Tracked Aircraft ({airspaceScope})</div>
          <div className="kpi-value">{telemetry.length}</div>
          <div className="kpi-hint">{snapshot?.sources?.telemetry || 'DEMO_TELEMETRY'}</div>
        </div>
      </div>

      {weather.length > 0 && (
        <div className="grid-3" style={{ marginBottom: '20px' }}>
          {weather.map((w) => (
            <div key={w.airport_code} className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <Wind size={16} color="#06b6d4" /> {w.airport_code} — {w.city}
                </strong>
                <StatusBadge status={w.severity} />
              </div>
              <div style={{ marginTop: '8px', fontSize: '14px' }}>
                <strong>{w.condition}</strong> · {w.temp_c}°C
              </div>
              <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                Wind: {w.wind_knots} kt · Visibility: {w.visibility_km} km
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '6px' }}>
                {w.advisory} · <span className="badge badge-cyan">{w.data_source}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="card" style={{ marginBottom: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '8px' }}>
          <h3 style={{ margin: 0 }}>Flight Schedule, Current Location &amp; Destination Time</h3>
          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            Click any flight row to open its live tracking &amp; details
          </span>
        </div>
        <DataTable
          columns={flightColumns}
          rows={flights}
          loading={loading}
          onRowClick={openFlightTracking}
          searchPlaceholder="Search flight #, airline, location, gate..."
          filterOptions={[
            { value: 'on_time', label: 'On Time' },
            { value: 'delayed', label: 'Delayed' },
            { value: 'cancelled', label: 'Cancelled' },
            { value: 'diverted', label: 'Diverted' },
          ]}
        />
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Radio size={17} color="#06b6d4" /> Live Aircraft Locations ({airspaceScope.toUpperCase()} ·{' '}
          {snapshot?.sources?.telemetry || 'DEMO_TELEMETRY'})
        </h3>
        <DataTable
          columns={telemetryColumns}
          rows={telemetry}
          loading={loading}
          onRowClick={openOnMap}
          searchPlaceholder="Search callsign, country, location..."
          filterKey="data_source"
          filterOptions={[
            { value: 'OPENSKY_LIVE', label: 'OpenSky Live' },
            { value: 'DEMO_TELEMETRY', label: 'Demo Telemetry' },
          ]}
        />
      </div>
    </div>
  );
}
