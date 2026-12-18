import { ArrowRight, Bot, Map as MapIcon, Plane, QrCode, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';

export default function LandingPage() {
  const [summary, setSummary] = useState(null);
  const [airports, setAirports] = useState([]);

  useEffect(() => {
    Promise.all([api.getSummary(), api.getAirports()])
      .then(([sumRes, apRes]) => {
        setSummary(sumRes.metrics);
        setAirports(apRes.airports || []);
      })
      .catch(() => {});
  }, []);

  return (
    <div>
      <section className="hero-banner">
        <span
          className="badge"
          style={{ background: 'rgba(34, 211, 238, 0.2)', color: '#67e8f9', marginBottom: '12px' }}
        >
          INTELLIGENT AIRPORT DISRUPTION RECOVERY · DEMO_DATA MODE
        </span>
        <h1 style={{ margin: '0 0 12px', fontSize: '34px', fontWeight: 800, lineHeight: 1.2 }}>
          AeroNexus Operations Command &amp; Passenger Recovery
        </h1>
        <p style={{ margin: '0 0 22px', maxWidth: '720px', color: '#cbd5e1', fontSize: '15.5px', lineHeight: 1.6 }}>
          Unified disruption monitoring across Hyderabad (HYD), Mumbai (BOM), and Visakhapatnam (VTZ).
          Detect delays, cancellations, and diversions early, coordinate gates, baggage, and crew, and
          assist passengers transparently with human-approved AI recovery plans.
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
          <Link to="/dashboard" className="btn btn-cyan">
            Open Admin Operations Center <ArrowRight size={16} />
          </Link>
          <Link
            to="/rebooking"
            className="btn"
            style={{ background: 'rgba(255,255,255,0.12)', color: '#fff', borderColor: 'rgba(255,255,255,0.28)' }}
          >
            Passenger Self-Service Portal
          </Link>
          <Link
            to="/auth"
            className="btn"
            style={{ background: 'transparent', color: '#cbd5e1', borderColor: 'rgba(255,255,255,0.25)' }}
          >
            Sign In / Register
          </Link>
        </div>
      </section>

      {summary && (
        <section className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-label">Supported Hubs</div>
            <div className="kpi-value">{summary.monitored_airports}</div>
            <div className="kpi-hint">HYD · BOM · VTZ</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Monitored Flights</div>
            <div className="kpi-value">{summary.total_flights}</div>
            <div className="kpi-hint">{summary.on_time_flights} operating on time</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Active Disruptions</div>
            <div className="kpi-value" style={{ color: '#dc2626' }}>
              {summary.open_disruptions}
            </div>
            <div className="kpi-hint">Delays, cancellations &amp; diversions</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Available Gates</div>
            <div className="kpi-value" style={{ color: '#0891b2' }}>
              {summary.available_gates} / {summary.total_gates}
            </div>
            <div className="kpi-hint">Real-time gate buffer</div>
          </div>
        </section>
      )}

      <div className="grid-3" style={{ marginBottom: '22px' }}>
        {airports.map((ap) => (
          <div key={ap.iata_code} className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="badge badge-cyan">{ap.iata_code} / {ap.icao_code}</span>
              <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Primary Hub</span>
            </div>
            <h3 style={{ margin: '10px 0 4px', fontSize: '17px' }}>{ap.city}</h3>
            <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--text-secondary)' }}>{ap.name}</p>
            <div style={{ marginTop: '10px', fontSize: '12px', color: 'var(--text-muted)' }}>
              Coordinates: {ap.latitude.toFixed(4)}° N, {ap.longitude.toFixed(4)}° E
            </div>
          </div>
        ))}
      </div>

      <div className="grid-2">
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
            <Bot size={20} color="#06b6d4" />
            <h3 style={{ margin: 0 }}>Six-Agent AI Recovery Pipeline</h3>
          </div>
          <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            Flight Delay, Passenger, Gate, Baggage, Crew, and Resolution agents work sequentially
            with human-in-the-loop approval before any real operational action.
          </p>
          <Link to="/agents" className="btn btn-primary btn-sm">
            Inspect AI Agents
          </Link>
        </div>

        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
            <QrCode size={20} color="#06b6d4" />
            <h3 style={{ margin: 0 }}>Passenger Self-Service &amp; QR Check-in</h3>
          </div>
          <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            Passengers can check flight status, review alternative flights, submit rebooking requests,
            and generate demo check-in QR references without exposing other travelers&apos; data.
          </p>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <Link to="/rebooking" className="btn btn-primary btn-sm">
              Rebooking Assistance
            </Link>
            <Link to="/map" className="btn btn-sm">
              <MapIcon size={14} /> Tracking Map
            </Link>
            <Link to="/flights/live" className="btn btn-sm">
              <Plane size={14} /> Live Monitor
            </Link>
          </div>
        </div>
      </div>

      <div className="alert alert-info" style={{ marginTop: '20px' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
          <ShieldCheck size={18} />
          <strong>Data Transparency:</strong> All flights, bookings, and aircraft states currently display
          clearly labelled <strong>DEMO_DATA</strong> until live API credentials are configured.
        </span>
      </div>
    </div>
  );
}
