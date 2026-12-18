import { AlertTriangle, Bell, MapPin, Plane, QrCode, Search } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PageHeader, StatusBadge } from '../components';
import { useAero } from '../hooks/useAeroContext';
import { api } from '../services/api';

export default function RebookingAssistancePage() {
  const { selectedAirport, notifications, pushToast } = useAero();
  const navigate = useNavigate();
  const [activeSection, setActiveSection] = useState('flights');
  const [searchQuery, setSearchQuery] = useState('');
  const [portalData, setPortalData] = useState(null);
  const [pnr, setPnr] = useState('AX2048');
  const [bookingResult, setBookingResult] = useState(null);
  const [selectedAlt, setSelectedAlt] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const loadPortalOverview = useCallback(async () => {
    try {
      const data = await api.getPassengerPortalOverview(searchQuery, selectedAirport);
      setPortalData(data);
    } catch {
      // keep existing state on transient error
    }
  }, [searchQuery, selectedAirport]);

  useEffect(() => {
    loadPortalOverview();
  }, [loadPortalOverview]);

  const handleFlightSearch = (e) => {
    e.preventDefault();
    loadPortalOverview();
  };

  const handleLookup = async (e) => {
    e?.preventDefault();
    setLoading(true);
    setError('');
    setSuccessMsg('');
    try {
      const data = await api.lookupBooking({ pnr });
      setBookingResult(data);
      setSelectedAlt(data.alternatives?.[0]?.flight_number || '');
    } catch (err) {
      setBookingResult(null);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRequestRebooking = async (e) => {
    e.preventDefault();
    if (!bookingResult?.booking?.pnr) return;
    setError('');
    setSuccessMsg('');
    try {
      const res = await api.requestRebooking(bookingResult.booking.pnr, {
        preferred_flight_number: selectedAlt,
        note,
      });
      setSuccessMsg(res.message);
      setBookingResult((prev) => ({ ...prev, booking: res.booking }));
      pushToast('Rebooking assistance request submitted.', 'success');
    } catch (err) {
      setError(err.message);
    }
  };

  const formatTime = (iso) =>
    iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '-';

  return (
    <div>
      <PageHeader
        title="Passenger Self-Service & Rebooking Portal"
        subtitle="Check flight status, view disruption announcements, request rebooking, and access your demo QR check-in."
        badge="PRIVACY PROTECTED · DEMO_DATA"
      />

      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '18px' }}>
        <button
          className={`btn btn-sm ${activeSection === 'flights' ? 'btn-primary' : ''}`}
          onClick={() => setActiveSection('flights')}
        >
          <Plane size={14} /> Flight Search &amp; Announcements
        </button>
        <button
          className={`btn btn-sm ${activeSection === 'booking' ? 'btn-primary' : ''}`}
          onClick={() => setActiveSection('booking')}
        >
          <Search size={14} /> My PNR, Rebooking &amp; QR Link
        </button>
        <button
          className={`btn btn-sm ${activeSection === 'notifications' ? 'btn-primary' : ''}`}
          onClick={() => setActiveSection('notifications')}
        >
          <Bell size={14} /> Notification History ({notifications.length})
        </button>
        <button
          className={`btn btn-sm ${activeSection === 'airports' ? 'btn-primary' : ''}`}
          onClick={() => setActiveSection('airports')}
        >
          <MapPin size={14} /> Airport Information (HYD · BOM · VTZ)
        </button>
      </div>

      {/* SECTION 1: Public Flight Search & Announcements */}
      {activeSection === 'flights' && (
        <div style={{ display: 'grid', gap: '18px' }}>
          <div className="card">
            <form onSubmit={handleFlightSearch} style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <input
                className="input"
                style={{ maxWidth: '340px' }}
                placeholder="Search flight #, airline, or HYD / BOM / VTZ..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <button className="btn btn-primary" type="submit">
                <Search size={15} /> Search Flights
              </button>
              {searchQuery && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => setSearchQuery('')}
                >
                  Clear
                </button>
              )}
            </form>
          </div>

          {(portalData?.announcements || []).length > 0 && (
            <div className="card">
              <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <AlertTriangle size={18} color="#f59e0b" /> Disruption Announcements
              </h3>
              <div style={{ display: 'grid', gap: '10px' }}>
                {portalData.announcements.map((a) => (
                  <div
                    key={a.flight_number}
                    style={{
                      padding: '12px',
                      borderRadius: '10px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-surface-alt)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <strong>{a.flight_number}</strong> ({a.airline}) · {a.route}
                      <StatusBadge status={a.status} />
                    </div>
                    <div style={{ fontSize: '13.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                      {a.message}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="card">
            <h3 style={{ marginTop: 0 }}>Flight Departure &amp; Arrival Schedule</h3>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Flight</th>
                    <th>Airline</th>
                    <th>Route</th>
                    <th>Departure (Sched / Est)</th>
                    <th>Arrival (Sched / Est)</th>
                    <th>Gate</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {(portalData?.flights || []).map((f) => (
                    <tr
                      key={f.id}
                      style={{ cursor: 'pointer' }}
                      onClick={() =>
                        navigate(`/map?flight=${encodeURIComponent(f.flight_number)}`)
                      }
                    >
                      <td><strong>{f.flight_number}</strong></td>
                      <td>{f.airline}</td>
                      <td>
                        {f.origin_code} → {f.destination_code}
                        {f.diverted_to ? ` (Diverted: ${f.diverted_to})` : ''}
                      </td>
                      <td>
                        {formatTime(f.scheduled_departure)} / {formatTime(f.estimated_departure)}
                      </td>
                      <td>
                        {formatTime(f.scheduled_arrival)} / {formatTime(f.estimated_arrival)}
                      </td>
                      <td>{f.gate_number || '-'}</td>
                      <td><StatusBadge status={f.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: PNR Lookup, Rebooking Request & QR Link */}
      {activeSection === 'booking' && (
        <div>
          <div className="alert alert-info">
            <span>
              <strong>Passenger Privacy:</strong> Only the exact PNR you enter is displayed. Other
              passengers&apos; personal details are never exposed.
            </span>
          </div>

          <div className="card" style={{ marginBottom: '20px' }}>
            <form onSubmit={handleLookup} style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <input
                className="input"
                style={{ maxWidth: '260px' }}
                placeholder="Enter PNR (e.g., AX2048)"
                value={pnr}
                onChange={(e) => setPnr(e.target.value.toUpperCase())}
                required
              />
              <button className="btn btn-primary" type="submit" disabled={loading}>
                <Search size={15} /> {loading ? 'Searching...' : 'Look Up My PNR'}
              </button>
              {['AX1024', 'AX2048', 'AX3072', 'AX4096'].map((sample) => (
                <button
                  key={sample}
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setPnr(sample)}
                >
                  Demo: {sample}
                </button>
              ))}
            </form>
          </div>

          {error && <div className="alert alert-error">{error}</div>}
          {successMsg && <div className="alert alert-success">{successMsg}</div>}

          {bookingResult && (
            <div className="grid-2">
              <div className="card">
                <h3 style={{ marginTop: 0 }}>My Booking &amp; Flight Details</h3>
                <div style={{ display: 'grid', gap: '8px', fontSize: '14px' }}>
                  <div>
                    PNR: <strong>{bookingResult.booking.pnr}</strong> · Booking Status:{' '}
                    <StatusBadge status={bookingResult.booking.booking_status} />
                  </div>
                  <div>Passenger: <strong>{bookingResult.booking.passenger?.full_name}</strong></div>
                  <div>
                    Flight: <strong>{bookingResult.flight?.flight_number}</strong> (
                    {bookingResult.flight?.airline}) ·{' '}
                    <StatusBadge status={bookingResult.flight?.status} />
                  </div>
                  <div>
                    Route: {bookingResult.flight?.origin_code} → {bookingResult.flight?.destination_code}
                  </div>
                  <div>
                    Departure: {formatTime(bookingResult.flight?.scheduled_departure)} (Est:{' '}
                    {formatTime(bookingResult.flight?.estimated_departure)}) · Gate{' '}
                    {bookingResult.flight?.gate_number || 'TBD'}
                  </div>
                  {bookingResult.flight?.disruption_reason && (
                    <div className="alert alert-info" style={{ margin: '6px 0 0' }}>
                      {bookingResult.flight.disruption_reason}
                    </div>
                  )}

                  <div style={{ marginTop: '8px' }}>
                    <Link
                      to={bookingResult.qr_checkin_path || `/qr-checkin?pnr=${bookingResult.booking.pnr}`}
                      className="btn btn-primary btn-sm"
                    >
                      <QrCode size={15} /> Open Demo QR Check-in Link
                    </Link>
                  </div>
                </div>
              </div>

              <div className="card">
                <h3 style={{ marginTop: 0 }}>Request Rebooking Assistance</h3>
                <form onSubmit={handleRequestRebooking} style={{ display: 'grid', gap: '12px' }}>
                  <div className="form-field">
                    <label>Recommended Alternative Flights</label>
                    {bookingResult.alternatives?.length > 0 ? (
                      <select
                        className="select"
                        value={selectedAlt}
                        onChange={(e) => setSelectedAlt(e.target.value)}
                      >
                        {bookingResult.alternatives.map((alt) => (
                          <option key={alt.id} value={alt.flight_number}>
                            {alt.flight_number} ({alt.airline}) · {alt.origin_code} →{' '}
                            {alt.destination_code} ({alt.status})
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                        No same-corridor alternative currently open; request manual desk assistance below.
                      </div>
                    )}
                  </div>
                  <div className="form-field">
                    <label>Assistance Note</label>
                    <input
                      className="input"
                      placeholder="e.g., Wheelchair required, window seat preferred"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                    />
                  </div>
                  <button className="btn btn-cyan" type="submit">
                    Submit Rebooking Assistance Request
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SECTION 3: Passenger Notification History */}
      {activeSection === 'notifications' && (
        <div className="card">
          <h3 style={{ marginTop: 0 }}>My Notification History (In-App Demo)</h3>
          <div style={{ display: 'grid', gap: '10px' }}>
            {notifications.map((n) => (
              <div
                key={n.id}
                style={{
                  padding: '12px',
                  borderRadius: '10px',
                  border: '1px solid var(--border-color)',
                  background: 'var(--bg-surface-alt)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong>{n.title}</strong>
                  <span className="badge badge-cyan">{n.channel}</span>
                </div>
                <p style={{ margin: '6px 0 2px', fontSize: '13.5px', color: 'var(--text-secondary)' }}>
                  {n.message}
                </p>
                <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>{n.time}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION 4: Airport Information */}
      {activeSection === 'airports' && (
        <div className="grid-3">
          {(portalData?.airports || []).map((ap) => {
            const wx = (portalData?.weather || []).find((w) => w.airport_code === ap.iata_code);
            return (
              <div key={ap.iata_code} className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="badge badge-cyan">
                    {ap.iata_code} / {ap.icao_code}
                  </span>
                  {wx && <StatusBadge status={wx.severity} />}
                </div>
                <h3 style={{ margin: '10px 0 4px' }}>{ap.city}</h3>
                <p style={{ margin: '0 0 8px', fontSize: '13.5px', color: 'var(--text-secondary)' }}>
                  {ap.name}
                </p>
                {wx && (
                  <div style={{ fontSize: '13px', marginBottom: '6px' }}>
                    <strong>Weather:</strong> {wx.condition} ({wx.temp_c}°C, Wind {wx.wind_knots} kt)
                    <div style={{ color: 'var(--text-muted)', fontSize: '12px' }}>
                      Advisory: {wx.advisory} ({wx.data_source})
                    </div>
                  </div>
                )}
                <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                  Timezone: {ap.timezone_name} · {ap.latitude.toFixed(4)}°N, {ap.longitude.toFixed(4)}°E
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
