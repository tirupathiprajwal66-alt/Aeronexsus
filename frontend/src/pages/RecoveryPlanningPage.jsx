import { Bot, CheckCircle2, RefreshCw, Users, XCircle } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader, StatusBadge } from '../components';
import { useAero } from '../hooks/useAeroContext';
import { api } from '../services/api';

export default function RecoveryPlanningPage() {
  const { selectedAirport, user, pushToast } = useAero();
  const [plans, setPlans] = useState([]);
  const [rebookingRequests, setRebookingRequests] = useState([]);
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  const isAdmin = user?.role === 'admin';

  const loadPlans = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [planRes, paxRes] = await Promise.all([
        api.getRecoveryPlans(priorityFilter),
        api.getPassengers(),
      ]);
      setPlans(planRes.plans || []);
      const pending = (paxRes.bookings || []).filter(
        (b) => b.booking_status === 'rebooking_requested'
      );
      setRebookingRequests(pending);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [priorityFilter]);

  useEffect(() => {
    loadPlans();
  }, [loadPlans]);

  const handleGenerate = async () => {
    setGenerating(true);
    setError('');
    try {
      const res = await api.runAgents(selectedAirport);
      pushToast(`Generated ${res.plans.length} AI recovery plan(s) via LangGraph.`, 'success');
      await loadPlans();
    } catch (err) {
      setError(err.message);
    } finally {
      setGenerating(false);
    }
  };

  const handleDecision = async (planId, decision) => {
    setError('');
    try {
      const res = await api.decideRecoveryPlan(planId, decision);
      setPlans((prev) => prev.map((p) => (p.id === planId ? res.plan : p)));
      pushToast(`Plan ${res.plan.plan_code} marked ${decision.toUpperCase()}`, 'success');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleConfirmRebook = async (pnr) => {
    setError('');
    try {
      await api.confirmPassengerRebooking(pnr);
      pushToast(`Passenger PNR ${pnr} rebooking confirmed (Admin approved).`, 'success');
      await loadPlans();
    } catch (err) {
      setError(err.message);
    }
  };

  const pendingCount = plans.filter((p) => p.approval_status === 'pending').length;
  const approvedCount = plans.filter((p) => p.approval_status === 'approved').length;
  const criticalHighCount = plans.filter(
    (p) => p.priority === 'critical' || p.priority === 'high'
  ).length;

  return (
    <div>
      <PageHeader
        title="Intelligent Recovery Planning"
        subtitle="AI-generated recovery plans & passenger rebooking approvals requiring human authorization."
        badge="HUMAN APPROVAL REQUIRED"
        actions={
          <>
            <button className="btn" onClick={loadPlans} disabled={loading}>
              <RefreshCw size={15} /> Refresh
            </button>
            <button
              className="btn btn-cyan"
              onClick={handleGenerate}
              disabled={!isAdmin || generating}
            >
              <Bot size={15} /> {generating ? 'Generating...' : 'Generate Plans with AI'}
            </button>
          </>
        }
      />

      {!isAdmin && (
        <div className="alert alert-info">
          <span>
            Sign in as <strong>Admin</strong> (<code>admin / Admin@123</code>) to generate new recovery
            plans or approve/reject recommendations.
          </span>
          <Link to="/auth" className="btn btn-cyan btn-sm">
            Sign In as Admin
          </Link>
        </div>
      )}

      {error && <div className="alert alert-error">{error}</div>}

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Total Plans</div>
          <div className="kpi-value">{plans.length}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Pending Approval</div>
          <div className="kpi-value" style={{ color: '#d97706' }}>
            {pendingCount}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Approved Plans</div>
          <div className="kpi-value" style={{ color: '#16a34a' }}>
            {approvedCount}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Critical / High Priority</div>
          <div className="kpi-value" style={{ color: '#dc2626' }}>
            {criticalHighCount}
          </div>
        </div>
      </div>

      {rebookingRequests.length > 0 && (
        <div className="card" style={{ marginBottom: '20px' }}>
          <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Users size={18} color="#06b6d4" /> Pending Passenger Rebooking Requests ({rebookingRequests.length})
          </h3>
          <div style={{ display: 'grid', gap: '10px' }}>
            {rebookingRequests.map((req) => (
              <div
                key={req.pnr}
                style={{
                  padding: '12px',
                  borderRadius: '10px',
                  border: '1px solid var(--border-color)',
                  background: 'var(--bg-surface-alt)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '10px',
                }}
              >
                <div>
                  <strong>PNR {req.pnr}</strong> — {req.passenger?.full_name} ({req.passenger?.loyalty_tier})
                  <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                    Booked Flight: {req.flight_number} ({req.origin_code} → {req.destination_code})
                  </div>
                </div>
                <button
                  className="btn btn-cyan btn-sm"
                  disabled={!isAdmin}
                  onClick={() => handleConfirmRebook(req.pnr)}
                >
                  <CheckCircle2 size={14} /> Approve &amp; Mark Rebooked
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '16px' }}>
        {['all', 'critical', 'high', 'medium', 'low'].map((lvl) => (
          <button
            key={lvl}
            className={`btn btn-sm ${priorityFilter === lvl ? 'btn-primary' : ''}`}
            onClick={() => setPriorityFilter(lvl)}
          >
            {lvl.toUpperCase()}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="card">Loading recovery plans...</div>
      ) : plans.length === 0 ? (
        <div className="card">
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            No recovery plans generated yet. Sign in as Admin and click{' '}
            <strong>Generate Plans with AI</strong> (or run the 6 agents on the AI Agent Monitoring page).
          </p>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '16px' }}>
          {plans.map((plan) => (
            <div key={plan.id} className="card">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '10px',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <strong>{plan.plan_code}</strong>
                  <span className="badge badge-cyan">
                    {plan.flight_number} ({plan.route})
                  </span>
                  <StatusBadge status={plan.priority} />
                </div>
                <StatusBadge status={plan.approval_status} />
              </div>

              <h3 style={{ margin: '10px 0 6px', fontSize: '17px' }}>{plan.title}</h3>
              <p style={{ margin: '0 0 10px', color: 'var(--text-secondary)', fontSize: '14px' }}>
                {plan.rationale}
              </p>

              {plan.recommended_actions?.length > 0 && (
                <ul style={{ margin: '0 0 12px', paddingLeft: '20px', fontSize: '13.5px' }}>
                  {plan.recommended_actions.map((act, i) => (
                    <li key={i}>{act}</li>
                  ))}
                </ul>
              )}

              <div
                style={{
                  display: 'grid',
                  gap: '6px',
                  padding: '12px',
                  borderRadius: '10px',
                  background: 'var(--bg-surface-alt)',
                  fontSize: '12.5px',
                  marginBottom: '14px',
                }}
              >
                <div>
                  <strong>Operational Conflicts:</strong> {plan.operational_conflicts || 'None'}
                </div>
                <div>
                  <strong>Unresolved Issues:</strong> {plan.unresolved_issues || 'None'}
                </div>
                <div>
                  <strong>Data Sources:</strong> {plan.data_sources}
                </div>
                <div>
                  <strong>Assumptions:</strong> {plan.assumptions}
                </div>
                <div>
                  <strong>Limitations:</strong> {plan.limitations}
                </div>
                {plan.reviewed_by && (
                  <div>
                    <strong>Human Review:</strong> {plan.approval_status.toUpperCase()} by{' '}
                    <code>{plan.reviewed_by}</code> at{' '}
                    {new Date(plan.reviewed_at).toLocaleString()}
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                <button
                  className="btn btn-cyan btn-sm"
                  disabled={!isAdmin}
                  onClick={() => handleDecision(plan.id, 'approved')}
                >
                  <CheckCircle2 size={15} /> Approve Plan
                </button>
                <button
                  className="btn btn-danger btn-sm"
                  disabled={!isAdmin}
                  onClick={() => handleDecision(plan.id, 'rejected')}
                >
                  <XCircle size={15} /> Reject Plan
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
