import { Moon, RefreshCw, ShieldCheck, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import { PageHeader, StatusBadge } from '../components';
import { useAero } from '../hooks/useAeroContext';
import { api } from '../services/api';

export default function SettingsPage() {
  const {
    theme,
    toggleTheme,
    autoRefreshSeconds,
    setAutoRefreshSeconds,
    health,
    refreshHealth,
  } = useAero();
  const [configStatus, setConfigStatus] = useState(null);

  useEffect(() => {
    api
      .getConfigStatus()
      .then(setConfigStatus)
      .catch(() => {});
  }, []);

  return (
    <div>
      <PageHeader
        title="Settings & API Configuration"
        subtitle="Manage UI preferences and safely inspect backend integration readiness."
        badge="NO SECRETS EXPOSED"
      />

      <div className="grid-2">
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Display &amp; Polling Preferences</h3>
          <div style={{ display: 'grid', gap: '14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <strong>Color Theme</strong>
                <div style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
                  Current mode: {theme.toUpperCase()}
                </div>
              </div>
              <button className="btn btn-primary" onClick={toggleTheme}>
                {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
                Switch to {theme === 'light' ? 'Dark' : 'Light'} Mode
              </button>
            </div>

            <div className="form-field">
              <label>Live Monitor Auto-Refresh Interval</label>
              <select
                className="select"
                value={autoRefreshSeconds}
                onChange={(e) => setAutoRefreshSeconds(Number(e.target.value))}
              >
                <option value={15}>Every 15 seconds</option>
                <option value={30}>Every 30 seconds</option>
                <option value={60}>Every 60 seconds</option>
              </select>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <strong>Backend Health</strong>
                <div style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
                  Database: {health?.database || 'Checking...'}
                </div>
              </div>
              <button className="btn" onClick={refreshHealth}>
                <RefreshCw size={14} /> Recheck API
              </button>
            </div>
          </div>
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <ShieldCheck size={18} color="#06b6d4" /> External API Status (.env)
          </h3>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
            API keys live strictly on the backend inside <code>.env</code>. Unconfigured services
            automatically fall back to clearly labelled <strong>DEMO_DATA</strong>.
          </p>

          {configStatus ? (
            <div style={{ display: 'grid', gap: '10px', fontSize: '13.5px' }}>
              <div>
                Database Engine: <strong>{configStatus.database_backend}</strong>
              </div>
              <div>
                Groq Model: <code>{configStatus.groq_model}</code>
              </div>
              {Object.entries(configStatus.integrations).map(([key, enabled]) => (
                <div
                  key={key}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    padding: '8px 10px',
                    borderRadius: '8px',
                    background: 'var(--bg-surface-alt)',
                  }}
                >
                  <span>{key.replace(/_/g, ' ').toUpperCase()}</span>
                  <StatusBadge status={enabled ? 'ok' : 'pending'} />
                </div>
              ))}
            </div>
          ) : (
            <p>Loading configuration status...</p>
          )}
        </div>
      </div>
    </div>
  );
}
