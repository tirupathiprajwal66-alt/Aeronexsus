import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { DataTable, PageHeader, StatusBadge } from '../components';
import { useAero } from '../hooks/useAeroContext';
import { api } from '../services/api';

export default function BaggageManagementPage() {
  const { user, pushToast } = useAero();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const isAdmin = user?.role === 'admin';

  const loadBaggage = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getBaggage();
      setItems(res.baggage || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBaggage();
  }, [loadBaggage]);

  const handleStatusUpdate = async (bag, status) => {
    try {
      await api.updateBaggage(bag.id, {
        status,
        issue_flag: status === 'hold' || status === 'reroute_required' || status === 'delayed',
      });
      pushToast(`Baggage ${bag.tag_number} -> ${status}`);
      loadBaggage();
    } catch (err) {
      setError(err.message);
    }
  };

  const columns = [
    { key: 'tag_number', label: 'Bag Tag', render: (r) => <strong>{r.tag_number}</strong> },
    { key: 'flight_number', label: 'Flight' },
    { key: 'passenger_name', label: 'Passenger' },
    { key: 'weight_kg', label: 'Weight', render: (r) => `${r.weight_kg} kg` },
    { key: 'current_location', label: 'Location' },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    { key: 'notes', label: 'Coordination Notes' },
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
          onChange={(e) => handleStatusUpdate(r, e.target.value)}
        >
          <option value="checked_in">Checked In</option>
          <option value="sorting">Sorting</option>
          <option value="loaded">Loaded</option>
          <option value="hold">Hold</option>
          <option value="reroute_required">Reroute Required</option>
          <option value="delayed">Delayed</option>
        </select>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Baggage Management"
        subtitle="Track checked baggage coordination, hold flags, and rerouting actions."
      />

      {!isAdmin && (
        <div className="alert alert-info">
          <span>Sign in as Admin to update baggage coordination statuses.</span>
          <Link to="/auth" className="btn btn-cyan btn-sm">
            Sign In
          </Link>
        </div>
      )}

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <DataTable
          columns={columns}
          rows={items}
          loading={loading}
          searchPlaceholder="Search tag #, flight, passenger..."
          filterOptions={[
            { value: 'hold', label: 'Hold' },
            { value: 'reroute_required', label: 'Reroute Required' },
            { value: 'checked_in', label: 'Checked In' },
            { value: 'loaded', label: 'Loaded' },
          ]}
        />
      </div>
    </div>
  );
}
