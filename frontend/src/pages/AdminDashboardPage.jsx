import { AlertTriangle, RefreshCw, UserCheck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AirportTrafficBars,
  PageHeader,
  StatusBadge,
  StatusDonutChart,
} from '../components';
import { useAero } from '../hooks/useAeroContext';
import { api } from '../services/api';

export default function AdminDashboardPage() {
  const { selectedAirport, user, setPendingVerification } = useAero();
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);
  const [flights, setFlights] = useState([]);
  const [gates, setGates] = useState([]);
  const [disruptions, setDisruptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [sumRes, fltRes, gateRes, disRes] = await Promise.all([
        api.getSummary(selectedAirport),
        api.getFlights(selectedAirport),
        api.getGates(selectedAirport),
        api.getDisruptions(),
      ]);
      setSummary(sumRes.metrics);
      setFlights(fltRes.flights || []);
      setGates(gateRes.gates || []);
      setDisruptions(disRes.disruptions || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [selectedAirport]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleVerifyFromDashboard = async () => {
    if (!user?.email) return;
    try {
      const res = await api.resendVerification(user.email);
      setPendingVerification({ email: user.email, ...(res.verification || {}) });
      navigate('/verify-email');
    } catch {
      navigate('/verify-email');
    }
  };

  return (
    <div>
      <PageHeader
        title={`Welcome, ${user?.full_name || 'Operator'}`}
        subtitle={`AeroNexus Home Dashboard · ${selectedAirport || 'HYD, BOM & VTZ'} operations`}
        actions={
          <>
            <Link to="/profile" className="btn">
              <UserCheck size={15} /> My Profile
            </Link>
            <button className="btn btn-primary" onClick={loadDashboard} disabled={loading}>
              <RefreshCw size={15} /> {loading ? 'Refreshing...' : 'Refresh Overview'}
            </button>
          </>
        }
      />

      {user && (
        <div className="alert alert-info">
          <div>
            <strong>Signed in as:</strong> {user.email} · Role:{' '}
            <span className="badge badge-cyan">{user.role}</span> · Verification:{' '}
            <StatusBadge status={user.email_verified ? 'ok' : 'pending'} /> · Registered:{' '}
            {user.created_at ? new Date(user.created_at).toLocaleDateString() : '-'}
          </div>
          {!user.email_verified && (
            <button className="btn btn-cyan btn-sm" onClick={handleVerifyFromDashboard}>
              Verify Email
            </button>
          )}
        </div>
      )}

      {error && <div className="alert alert-error">{error}</div>}

      {summary && (
        <section className="kpi-grid">
          <div className="kpi-card" onClick={() => navigate('/flights/live')}>
            <div className="kpi-label">Monitored Flights</div>
            <div className="kpi-value">{summary.total_flights}</div>
            <div className="kpi-hint">{summary.on_time_flights} on time →</div>
          </div>
          <div className="kpi-card" onClick={() => navigate('/flights/live')}>
            <div className="kpi-label">Delayed Flights</div>
            <div className="kpi-value" style={{ color: '#d97706' }}>
              {summary.delayed_flights}
            </div>
            <div className="kpi-hint">View live monitor →</div>
          </div>
          <div className="kpi-card" onClick={() => navigate('/recovery')}>
            <div className="kpi-label">Cancelled / Diverted</div>
            <div className="kpi-value" style={{ color: '#dc2626' }}>
              {summary.cancelled_flights + summary.diverted_flights}
            </div>
            <div className="kpi-hint">Open recovery planner →</div>
          </div>
          <div className="kpi-card" onClick={() => navigate('/passengers')}>
            <div className="kpi-label">Affected Passengers</div>
            <div className="kpi-value">{summary.affected_passengers}</div>
            <div className="kpi-hint">Inspect impacted PNRs →</div>
          </div>
          <div className="kpi-card" onClick={() => navigate('/gates')}>
            <div className="kpi-label">Available Gates</div>
            <div className="kpi-value" style={{ color: '#0891b2' }}>
              {summary.available_gates} / {summary.total_gates}
            </div>
            <div className="kpi-hint">Manage gate board →</div>
          </div>
          <div className="kpi-card" onClick={() => navigate('/crew')}>
            <div className="kpi-label">Baggage &amp; Crew Alerts</div>
            <div className="kpi-value" style={{ color: '#dc2626' }}>
              {summary.baggage_issues + summary.crew_conflicts}
            </div>
            <div className="kpi-hint">
              {summary.baggage_issues} baggage · {summary.crew_conflicts} crew
            </div>
          </div>
        </section>
      )}

      <div className="grid-2">
        <StatusDonutChart metrics={summary} />
        <AirportTrafficBars flights={flights} gates={gates} />
      </div>

      <div className="card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '12px',
          }}
        >
          <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <AlertTriangle size={18} color="#f59e0b" /> Active Disruption Incidents
          </h3>
          <button className="btn btn-sm btn-cyan" onClick={() => navigate('/agents')}>
            View 6 AI Agents
          </button>
        </div>

        <div style={{ display: 'grid', gap: '10px' }}>
          {disruptions.map((d) => (
            <div
              key={d.id}
              style={{
                padding: '12px 14px',
                borderRadius: '10px',
                border: '1px solid var(--border-color)',
                background: 'var(--bg-surface-alt)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '12px',
                flexWrap: 'wrap',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <strong>{d.flight_number}</strong>
                  <StatusBadge status={d.severity} />
                  <StatusBadge status={d.disruption_type} />
                </div>
                <div style={{ fontSize: '13.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                  {d.description}
                </div>
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  className="btn btn-sm btn-primary"
                  onClick={() => navigate(`/map?flight=${encodeURIComponent(d.flight_number)}`)}
                >
                  Track Flight
                </button>
                <button className="btn btn-sm" onClick={() => navigate('/recovery')}>
                  Plan Recovery
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
