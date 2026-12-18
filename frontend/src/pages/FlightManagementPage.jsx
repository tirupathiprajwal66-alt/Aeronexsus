import { MapPin, Plus } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { DataTable, PageHeader, StatusBadge } from '../components';
import { useAero } from '../hooks/useAeroContext';
import { api } from '../services/api';

export default function FlightManagementPage() {
  const { selectedAirport, user, pushToast } = useAero();
  const navigate = useNavigate();
  const [flights, setFlights] = useState([]);
  const [worldAirports, setWorldAirports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    flight_number: '',
    airline: 'IndiGo',
    origin_code: 'HYD',
    destination_code: 'DEL',
    gate_number: 'A14',
    status: 'on_time',
    delay_minutes: 0,
    disruption_reason: '',
  });

  const isAdmin = user?.role === 'admin';

  const loadFlights = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [fltRes, apRes] = await Promise.all([
        api.getFlights(selectedAirport),
        api.getWorldAirports(),
      ]);
      setFlights(fltRes.flights || []);
      setWorldAirports(apRes.airports || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [selectedAirport]);

  useEffect(() => {
    loadFlights();
  }, [loadFlights]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.createFlight({
        ...form,
        delay_minutes: Number(form.delay_minutes) || 0,
      });
      pushToast(`Created demo flight ${form.flight_number.toUpperCase()}`, 'success');
      setForm((prev) => ({ ...prev, flight_number: '', disruption_reason: '', delay_minutes: 0 }));
      loadFlights();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleQuickStatus = async (flight, newStatus) => {
    try {
      await api.updateFlight(flight.id, {
        status: newStatus,
        delay_minutes: newStatus === 'delayed' ? Math.max(flight.delay_minutes, 45) : 0,
      });
      pushToast(`Updated ${flight.flight_number} -> ${newStatus}`);
      loadFlights();
    } catch (err) {
      setError(err.message);
    }
  };

  const columns = [
    { key: 'flight_number', label: 'Flight', render: (r) => <strong>{r.flight_number}</strong> },
    { key: 'airline', label: 'Airline' },
    {
      key: 'origin_code',
      label: 'Route',
      render: (r) => `${r.origin_code} → ${r.destination_code}`,
    },
    { key: 'gate_number', label: 'Gate' },
    { key: 'delay_minutes', label: 'Delay (min)' },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'actions',
      label: 'Quick Actions',
      sortable: false,
      render: (r) => (
        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
          <select
            className="select"
            style={{ width: 'auto', padding: '5px 8px', fontSize: '12px' }}
            value={r.status}
            disabled={!isAdmin}
            onChange={(e) => handleQuickStatus(r, e.target.value)}
          >
            <option value="on_time">On Time</option>
            <option value="delayed">Delayed</option>
            <option value="cancelled">Cancelled</option>
            <option value="diverted">Diverted</option>
            <option value="boarding">Boarding</option>
          </select>
          <button
            className="btn btn-sm"
            onClick={() => navigate(`/map?flight=${encodeURIComponent(r.flight_number)}`)}
          >
            <MapPin size={13} /> Track
          </button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Flight Management"
        subtitle="Create demo flights and update flight disruption statuses in SQLite."
      />

      {!isAdmin && (
        <div className="alert alert-info">
          <span>
            Viewing in read-only mode. Sign in as an <strong>Admin</strong> (<code>admin / Admin@123</code>)
            to add or modify flights.
          </span>
          <Link to="/auth" className="btn btn-cyan btn-sm">
            Sign In as Admin
          </Link>
        </div>
      )}

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card" style={{ marginBottom: '20px' }}>
        <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Plus size={18} color="#06b6d4" /> Add Demo Flight
        </h3>
        <form onSubmit={handleCreate} className="form-grid">
          <div className="form-field">
            <label>Flight Number</label>
            <input
              className="input"
              required
              placeholder="e.g., 6E-882"
              value={form.flight_number}
              onChange={(e) => setForm({ ...form, flight_number: e.target.value })}
            />
          </div>
          <div className="form-field">
            <label>Airline</label>
            <input
              className="input"
              required
              value={form.airline}
              onChange={(e) => setForm({ ...form, airline: e.target.value })}
            />
          </div>
          <div className="form-field">
            <label>Origin (Any 3-letter IATA)</label>
            <input
              className="input"
              list="world-iata-codes"
              required
              maxLength={3}
              value={form.origin_code}
              onChange={(e) => setForm({ ...form, origin_code: e.target.value.toUpperCase() })}
              placeholder="e.g., HYD, DEL, LHR"
            />
          </div>
          <div className="form-field">
            <label>Destination (Any 3-letter IATA)</label>
            <input
              className="input"
              list="world-iata-codes"
              required
              maxLength={3}
              value={form.destination_code}
              onChange={(e) =>
                setForm({ ...form, destination_code: e.target.value.toUpperCase() })
              }
              placeholder="e.g., BOM, DXB, JFK"
            />
          </div>
          <datalist id="world-iata-codes">
            {worldAirports.map((ap) => (
              <option key={ap.iata_code} value={ap.iata_code}>
                {ap.iata_code} — {ap.city}, {ap.country}
              </option>
            ))}
          </datalist>
          <div className="form-field">
            <label>Status</label>
            <select
              className="select"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              <option value="on_time">On Time</option>
              <option value="delayed">Delayed</option>
              <option value="cancelled">Cancelled</option>
              <option value="diverted">Diverted</option>
            </select>
          </div>
          <div className="form-field">
            <label>Delay (Minutes)</label>
            <input
              className="input"
              type="number"
              min="0"
              value={form.delay_minutes}
              onChange={(e) => setForm({ ...form, delay_minutes: e.target.value })}
            />
          </div>
          <div className="form-field">
            <label>Gate</label>
            <input
              className="input"
              value={form.gate_number}
              onChange={(e) => setForm({ ...form, gate_number: e.target.value })}
            />
          </div>
          <div className="form-field" style={{ display: 'flex', alignItems: 'flex-end' }}>
            <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={!isAdmin}>
              Add Flight
            </button>
          </div>
        </form>
      </div>

      <div className="card">
        <DataTable
          columns={columns}
          rows={flights}
          loading={loading}
          onRowClick={(r) => navigate(`/map?flight=${encodeURIComponent(r.flight_number)}`)}
          searchPlaceholder="Search flights..."
        />
      </div>
    </div>
  );
}
