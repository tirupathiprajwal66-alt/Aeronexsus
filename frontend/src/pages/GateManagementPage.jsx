import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { DataTable, PageHeader, StatusBadge } from '../components';
import { useAero } from '../hooks/useAeroContext';
import { api } from '../services/api';

export default function GateManagementPage() {
  const { selectedAirport, user, pushToast } = useAero();
  const [gates, setGates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const isAdmin = user?.role === 'admin';

  const loadGates = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getGates(selectedAirport);
      setGates(res.gates || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [selectedAirport]);

  useEffect(() => {
    loadGates();
  }, [loadGates]);

  const handleStatusChange = async (gate, status) => {
    try {
      await api.updateGate(gate.id, {
        status,
        assigned_flight_number: status === 'available' ? '' : gate.assigned_flight_number,
      });
      pushToast(`Gate ${gate.airport_code} ${gate.gate_number} -> ${status}`);
      loadGates();
    } catch (err) {
      setError(err.message);
    }
  };

  const columns = [
    { key: 'airport_code', label: 'Airport', render: (r) => <strong>{r.airport_code}</strong> },
    { key: 'gate_number', label: 'Gate', render: (r) => <strong>{r.gate_number}</strong> },
    { key: 'terminal', label: 'Terminal' },
    { key: 'aircraft_type_limit', label: 'Compatibility' },
    { key: 'assigned_flight_number', label: 'Assigned Flight' },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'actions',
      label: 'Update Status',
      sortable: false,
      render: (r) => (
        <select
          className="select"
          style={{ width: 'auto', padding: '5px 8px', fontSize: '12px' }}
          value={r.status}
          disabled={!isAdmin}
          onChange={(e) => handleStatusChange(r, e.target.value)}
        >
          <option value="available">Available</option>
          <option value="occupied">Occupied</option>
          <option value="conflict">Conflict</option>
          <option value="maintenance">Maintenance</option>
        </select>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Gate Management"
        subtitle="Monitor gate availability, resolve conflicts, and inspect terminal capacity."
      />

      {!isAdmin && (
        <div className="alert alert-info">
          <span>Sign in as Admin to reassign or release gates.</span>
          <Link to="/auth" className="btn btn-cyan btn-sm">
            Sign In
          </Link>
        </div>
      )}

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <DataTable
          columns={columns}
          rows={gates}
          loading={loading}
          searchPlaceholder="Search airport, gate, flight..."
          filterOptions={[
            { value: 'available', label: 'Available' },
            { value: 'occupied', label: 'Occupied' },
            { value: 'conflict', label: 'Conflict' },
            { value: 'maintenance', label: 'Maintenance' },
          ]}
        />
      </div>
    </div>
  );
}
