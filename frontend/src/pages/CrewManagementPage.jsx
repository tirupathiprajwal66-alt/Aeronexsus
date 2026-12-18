import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { DataTable, PageHeader, StatusBadge } from '../components';
import { useAero } from '../hooks/useAeroContext';
import { api } from '../services/api';

export default function CrewManagementPage() {
  const { user, pushToast } = useAero();
  const [crew, setCrew] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const isAdmin = user?.role === 'admin';

  const loadCrew = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getCrew();
      setCrew(res.crew || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCrew();
  }, [loadCrew]);

  const handleStatusChange = async (member, status) => {
    try {
      await api.updateCrew(member.id, { status });
      pushToast(`Crew ${member.employee_id} -> ${status}`);
      loadCrew();
    } catch (err) {
      setError(err.message);
    }
  };

  const columns = [
    { key: 'employee_id', label: 'ID', render: (r) => <strong>{r.employee_id}</strong> },
    { key: 'full_name', label: 'Crew Member' },
    { key: 'role', label: 'Role' },
    { key: 'base_airport', label: 'Base' },
    {
      key: 'assigned_flight_number',
      label: 'Assignment',
      render: (r) => r.assigned_flight_number || 'Standby Pool',
    },
    {
      key: 'duty_hours_used',
      label: 'Duty Utilization',
      render: (r) => {
        const pct = Math.min(100, Math.round((r.duty_hours_used / r.max_duty_hours) * 100));
        return (
          <div style={{ minWidth: '130px' }}>
            <div style={{ fontSize: '12px', marginBottom: '4px' }}>
              {r.duty_hours_used}h / {r.max_duty_hours}h ({r.duty_hours_remaining}h left)
            </div>
            <div className="progress-track">
              <div
                className="progress-fill"
                style={{
                  width: `${pct}%`,
                  background: pct >= 85 ? '#ef4444' : '#06b6d4',
                }}
              />
            </div>
          </div>
        );
      },
    },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'actions',
      label: 'Update',
      sortable: false,
      render: (r) => (
        <select
          className="select"
          style={{ width: 'auto', padding: '5px 8px', fontSize: '12px' }}
          value={r.status}
          disabled={!isAdmin}
          onChange={(e) => handleStatusChange(r, e.target.value)}
        >
          <option value="assigned">Assigned</option>
          <option value="standby">Standby</option>
          <option value="conflict">Conflict</option>
          <option value="rest_required">Rest Required</option>
        </select>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Crew Management"
        subtitle="Monitor flight crew duty-time limits, standby reserves, and compliance flags."
      />

      {!isAdmin && (
        <div className="alert alert-info">
          <span>Sign in as Admin to update crew standby or conflict statuses.</span>
          <Link to="/auth" className="btn btn-cyan btn-sm">
            Sign In
          </Link>
        </div>
      )}

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <DataTable
          columns={columns}
          rows={crew}
          loading={loading}
          searchPlaceholder="Search crew ID, name, role, base..."
          filterOptions={[
            { value: 'assigned', label: 'Assigned' },
            { value: 'standby', label: 'Standby' },
            { value: 'conflict', label: 'Conflict' },
            { value: 'rest_required', label: 'Rest Required' },
          ]}
        />
      </div>
    </div>
  );
}
