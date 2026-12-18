import { ShieldAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import { DataTable, PageHeader, StatusBadge } from '../components';
import { api } from '../services/api';

export default function PassengerManagementPage() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .getPassengers()
      .then((res) => setBookings(res.bookings || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const columns = [
    { key: 'pnr', label: 'PNR', render: (r) => <strong>{r.pnr}</strong> },
    {
      key: 'passenger_name',
      label: 'Passenger',
      render: (r) => r.passenger?.full_name || '-',
      searchValue: (r) => r.passenger?.full_name,
      sortValue: (r) => r.passenger?.full_name,
    },
    {
      key: 'loyalty_tier',
      label: 'Tier',
      render: (r) => r.passenger?.loyalty_tier || 'Standard',
      sortValue: (r) => r.passenger?.loyalty_tier,
    },
    { key: 'flight_number', label: 'Flight' },
    {
      key: 'route',
      label: 'Route',
      render: (r) => `${r.origin_code} → ${r.destination_code}`,
      searchValue: (r) => `${r.origin_code} ${r.destination_code}`,
    },
    {
      key: 'connecting_flight_number',
      label: 'Connection',
      render: (r) => (r.has_connecting_flight ? r.connecting_flight_number : 'None'),
    },
    {
      key: 'special_assistance',
      label: 'Assistance',
      render: (r) => r.passenger?.special_assistance || '-',
    },
    {
      key: 'booking_status',
      label: 'Booking Status',
      render: (r) => <StatusBadge status={r.booking_status} />,
    },
  ];

  return (
    <div>
      <PageHeader
        title="Passenger & Booking Management"
        subtitle="Track impacted travelers, loyalty tiers, special assistance needs, and connecting flight risks."
      />

      <div className="alert alert-info">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
          <ShieldAlert size={17} />
          <strong>Privacy Protection Active:</strong> Personal passenger email and phone fields are masked from
          general dashboard responses.
        </span>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <DataTable
          columns={columns}
          rows={bookings}
          loading={loading}
          searchPlaceholder="Search PNR, passenger name, flight..."
          filterKey="booking_status"
          filterOptions={[
            { value: 'impacted', label: 'Impacted' },
            { value: 'rebooking_requested', label: 'Rebooking Requested' },
            { value: 'confirmed', label: 'Confirmed' },
          ]}
        />
      </div>
    </div>
  );
}
