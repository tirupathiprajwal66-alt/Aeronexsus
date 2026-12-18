import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { useEffect, useState } from 'react';
import { DataTable, PageHeader } from '../components';
import { api } from '../services/api';

export default function ReportsAuditPage() {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .getReportsOverview()
      .then(setReport)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const metrics = report?.metrics;
  const logs = report?.audit_logs || [];

  const columns = [
    { key: 'created_at', label: 'Timestamp', render: (r) => new Date(r.created_at).toLocaleString() },
    { key: 'actor', label: 'Actor', render: (r) => <strong>{r.actor}</strong> },
    { key: 'action', label: 'Action' },
    { key: 'resource_type', label: 'Resource' },
    { key: 'resource_id', label: 'Ref ID' },
    { key: 'details', label: 'Details' },
  ];

  return (
    <div>
      <PageHeader
        title="Reports & Audit Logs"
        subtitle="Full operational KPI summary, downloadable CSV/PDF reports, and immutable audit history."
        actions={
          <>
            <a className="btn btn-primary" href={api.getReportCsvUrl()} download>
              <FileSpreadsheet size={15} /> Export CSV Report
            </a>
            <a className="btn btn-cyan" href={api.getReportPdfUrl()} download>
              <FileText size={15} /> <Download size={14} /> Download PDF Report
            </a>
          </>
        }
      />

      {error && <div className="alert alert-error">{error}</div>}

      {metrics && (
        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-label">Monitored Flights</div>
            <div className="kpi-value">{metrics.total_monitored_flights}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Delayed / Cancelled</div>
            <div className="kpi-value">
              {metrics.delayed_flights} / {metrics.cancelled_flights}
            </div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Affected Passengers</div>
            <div className="kpi-value">{metrics.affected_passengers}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Available Gates</div>
            <div className="kpi-value">
              {metrics.available_gates} / {metrics.total_gates}
            </div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Baggage &amp; Crew Issues</div>
            <div className="kpi-value">
              {metrics.baggage_issues} / {metrics.crew_conflicts}
            </div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Recovery Plans (Approved / Total)</div>
            <div className="kpi-value">
              {metrics.recovery_plans_approved} / {metrics.recovery_plans_total}
            </div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">AI Agent Runs</div>
            <div className="kpi-value">{metrics.agent_runs_count}</div>
          </div>
        </div>
      )}

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Operational Activity &amp; Audit History</h3>
        <DataTable
          columns={columns}
          rows={logs}
          loading={loading}
          searchPlaceholder="Search actor, action, resource..."
        />
      </div>
    </div>
  );
}
