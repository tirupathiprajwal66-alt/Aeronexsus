import { ArrowRight, Bot, ChevronDown, ChevronUp, Play, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader, StatusBadge } from '../components';
import { useAero } from '../hooks/useAeroContext';
import { api } from '../services/api';

const AGENT_DEFS = [
  {
    key: 'flight_delay_agent',
    step: 1,
    name: 'Flight Delay Agent',
    role: 'Analyses delays, cancellations & diversions and scores disruption severity.',
  },
  {
    key: 'passenger_agent',
    step: 2,
    name: 'Passenger Agent',
    role: 'Identifies impacted PNRs, connecting flight risks & ranks rebooking priority.',
  },
  {
    key: 'gate_agent',
    step: 3,
    name: 'Gate Agent',
    role: 'Finds gate conflicts and recommends compatible free gates across HYD/BOM/VTZ.',
  },
  {
    key: 'baggage_agent',
    step: 4,
    name: 'Baggage Agent',
    role: 'Matches checked bags with disrupted flights and flags hold/reroute actions.',
  },
  {
    key: 'crew_agent',
    step: 5,
    name: 'Crew Agent',
    role: 'Checks duty-hour caps and suggests compliant standby crew replacements.',
  },
  {
    key: 'resolution_agent',
    step: 6,
    name: 'Resolution Agent',
    role: 'Synthesizes all five reports into prioritized recovery plans for human approval.',
  },
];

export default function AgentMonitoringPage() {
  const { selectedAirport, user, pushToast } = useAero();
  const [runs, setRuns] = useState([]);
  const [activeRun, setActiveRun] = useState(null);
  const [expandedJson, setExpandedJson] = useState({});
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');

  const isAdmin = user?.role === 'admin';

  const loadRuns = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getAgentRuns(15);
      const list = res.runs || [];
      setRuns(list);
      setActiveRun((prev) => {
        if (!list.length) return null;
        if (prev) {
          return list.find((r) => r.id === prev.id) || list[0];
        }
        return list[0];
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRuns();
  }, [loadRuns]);

  const handleRunPipeline = async () => {
    setRunning(true);
    setError('');
    try {
      const res = await api.runAgents(selectedAirport);
      pushToast(
        `LangGraph 6-Agent run ${res.run.run_code} completed (${res.plans.length} recovery plans generated).`,
        'success'
      );
      await loadRuns();
      setActiveRun(res.run);
    } catch (err) {
      setError(err.message);
    } finally {
      setRunning(false);
    }
  };

  const toggleJson = (key) => {
    setExpandedJson((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div>
      <PageHeader
        title="AI Agent Monitoring"
        subtitle="Sequential 6-agent LangGraph + Groq Llama 3.3 disruption analysis pipeline"
        badge={activeRun ? activeRun.llm_mode : 'LANGGRAPH READY'}
        actions={
          <>
            <button className="btn" onClick={loadRuns} disabled={loading}>
              <RefreshCw size={15} /> Refresh History
            </button>
            <button
              className="btn btn-cyan"
              onClick={handleRunPipeline}
              disabled={!isAdmin || running}
            >
              <Play size={15} />
              {running
                ? 'Running 6 Agents...'
                : `Run 6-Agent Workflow (${selectedAirport || 'ALL HUBS'})`}
            </button>
          </>
        }
      />

      {!isAdmin && (
        <div className="alert alert-info">
          <span>
            Sign in as <strong>Admin</strong> (<code>admin / Admin@123</code>) to trigger new LangGraph AI
            runs.
          </span>
          <Link to="/auth" className="btn btn-cyan btn-sm">
            Sign In as Admin
          </Link>
        </div>
      )}

      <div className="alert alert-info">
        <span>
          <strong>Fact-Grounding &amp; Safety Policy:</strong> Agents analyze strictly validated SQLite/API
          facts. When <code>GROQ_API_KEY</code> is set in <code>.env</code>, Groq Llama 3.3 writes natural-language
          explanations; otherwise the validated deterministic engine runs cleanly. All recovery actions require human approval.
        </span>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {/* Pipeline Flow Ribbon */}
      <div className="card" style={{ marginBottom: '20px' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '8px',
            marginBottom: '12px',
          }}
        >
          <h3 style={{ margin: 0 }}>LangGraph Workflow Sequence</h3>
          {activeRun && (
            <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
              Inspecting Run: <strong>{activeRun.run_code}</strong> ({activeRun.airport_filter}) ·{' '}
              <StatusBadge status={activeRun.status === 'completed' ? 'ok' : activeRun.status} />
            </span>
          )}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
          {AGENT_DEFS.map((ag, index) => {
            const st = activeRun?.agent_statuses?.[ag.key]?.status || 'pending';
            return (
              <div key={ag.key} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span className={`badge ${st === 'completed' ? 'badge-ok' : 'badge-cyan'}`}>
                  {ag.step}. {ag.name} ({st})
                </span>
                {index < AGENT_DEFS.length - 1 && <ArrowRight size={14} color="var(--text-muted)" />}
              </div>
            );
          })}
        </div>
      </div>

      {/* Six Agent Cards */}
      <div className="grid-3" style={{ marginBottom: '22px' }}>
        {AGENT_DEFS.map((ag) => {
          const statusInfo = activeRun?.agent_statuses?.[ag.key];
          const output = activeRun?.agent_outputs?.[ag.key];
          const isOpen = !!expandedJson[ag.key];

          return (
            <div key={ag.key} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontWeight: 800 }}>
                  <Bot size={17} color="#06b6d4" /> Agent {ag.step}
                </span>
                <StatusBadge
                  status={statusInfo?.status === 'completed' ? 'ok' : statusInfo?.status || 'pending'}
                />
              </div>

              <h3 style={{ margin: 0, fontSize: '16.5px' }}>{ag.name}</h3>
              <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                {ag.role}
              </p>

              {statusInfo && (
                <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                  Mode: <code>{statusInfo.mode}</code> · {statusInfo.duration_ms} ms · Retries:{' '}
                  {statusInfo.retries}
                </div>
              )}

              {output?.ai_explanation && (
                <div
                  style={{
                    padding: '10px',
                    borderRadius: '8px',
                    background: 'var(--bg-surface-alt)',
                    border: '1px solid var(--border-color)',
                    fontSize: '13px',
                  }}
                >
                  {output.ai_explanation}
                </div>
              )}

              {output && (
                <div>
                  <button
                    className="btn btn-sm"
                    style={{ width: '100%' }}
                    onClick={() => toggleJson(ag.key)}
                  >
                    {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    {isOpen ? 'Hide Structured JSON' : 'Inspect Structured JSON'}
                  </button>
                  {isOpen && (
                    <pre
                      style={{
                        marginTop: '8px',
                        padding: '10px',
                        borderRadius: '8px',
                        background: '#061326',
                        color: '#67e8f9',
                        fontSize: '11.5px',
                        maxHeight: '220px',
                        overflow: 'auto',
                      }}
                    >
                      {JSON.stringify(output, null, 2)}
                    </pre>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Run History */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
          <h3 style={{ margin: 0 }}>Recent LangGraph Runs ({runs.length})</h3>
          <Link to="/recovery" className="btn btn-sm btn-primary">
            Open Recovery Plans
          </Link>
        </div>

        {runs.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', fontSize: '13.5px' }}>
            No agent runs recorded yet. Sign in as Admin and click &ldquo;Run 6-Agent Workflow&rdquo; above.
          </p>
        ) : (
          <div style={{ display: 'grid', gap: '8px' }}>
            {runs.map((r) => (
              <button
                key={r.id}
                className={`btn ${activeRun?.id === r.id ? 'btn-primary' : ''}`}
                style={{ justifyContent: 'space-between', textAlign: 'left' }}
                onClick={() => setActiveRun(r)}
              >
                <span>
                  <strong>{r.run_code}</strong> · Hub: {r.airport_filter} · By: {r.triggered_by} ·{' '}
                  <code>{r.llm_mode}</code>
                </span>
                <span style={{ fontSize: '12px' }}>
                  {new Date(r.started_at).toLocaleString()}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
