import { RefreshCw, Send } from 'lucide-react';
import { useState } from 'react';
import { PageHeader, StatusBadge } from '../components';
import { useAero } from '../hooks/useAeroContext';

export default function PassengerNotificationsPage() {
  const { notifications, refreshNotifications, addNotification, pushToast } = useAero();
  const [form, setForm] = useState({
    title: '',
    message: '',
    channel: 'in_app',
    pnr: 'AX2048',
    flight_number: 'AI-518',
  });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const handleSend = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.message.trim()) return;
    setSending(true);
    setError('');
    try {
      const sent = await addNotification(form);
      pushToast(
        `Notification logged (${sent.channel.toUpperCase()} · ${sent.delivery_status})`,
        sent.delivery_status === 'failed' ? 'error' : 'success'
      );
      setForm((prev) => ({ ...prev, title: '', message: '' }));
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Passenger Notifications"
        subtitle="In-app alerts plus optional SMTP Email & WhatsApp Cloud API with honest delivery status."
        badge="HONEST DELIVERY STATUS"
        actions={
          <button className="btn" onClick={refreshNotifications}>
            <RefreshCw size={15} /> Refresh History
          </button>
        }
      />

      <div className="alert alert-info">
        <span>
          <strong>Honest Delivery Policy:</strong> In-app alerts deliver directly to the portal. Email
          and WhatsApp channels only send externally when real credentials exist in <code>.env</code>;
          otherwise they record <strong>DEMO_NOT_SENT</strong> and never falsely claim delivery.
        </span>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="grid-2">
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Dispatch Passenger Notification</h3>
          <form onSubmit={handleSend} style={{ display: 'grid', gap: '12px' }}>
            <div className="form-grid">
              <div className="form-field">
                <label>Delivery Channel</label>
                <select
                  className="select"
                  value={form.channel}
                  onChange={(e) => setForm({ ...form, channel: e.target.value })}
                >
                  <option value="in_app">In-App Portal Alert</option>
                  <option value="email">Email (SMTP Optional)</option>
                  <option value="whatsapp">WhatsApp Business Cloud API (Optional)</option>
                </select>
              </div>
              <div className="form-field">
                <label>PNR (Optional)</label>
                <input
                  className="input"
                  value={form.pnr}
                  onChange={(e) => setForm({ ...form, pnr: e.target.value.toUpperCase() })}
                  placeholder="e.g., AX2048"
                />
              </div>
            </div>

            <div className="form-field">
              <label>Flight Number (Optional)</label>
              <input
                className="input"
                value={form.flight_number}
                onChange={(e) => setForm({ ...form, flight_number: e.target.value.toUpperCase() })}
                placeholder="e.g., AI-518"
              />
            </div>

            <div className="form-field">
              <label>Notification Title</label>
              <input
                className="input"
                required
                placeholder="e.g., Rebooking Option Ready for AI-518"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </div>

            <div className="form-field">
              <label>Message Body</label>
              <textarea
                className="input"
                rows={4}
                required
                placeholder="Enter clear passenger disruption & recovery message..."
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={sending}>
              <Send size={15} /> {sending ? 'Dispatching...' : 'Dispatch Notification'}
            </button>
          </form>
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0 }}>Persisted Notification History ({notifications.length})</h3>
          <div style={{ display: 'grid', gap: '10px', maxHeight: '470px', overflowY: 'auto' }}>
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
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: '8px',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                  }}
                >
                  <strong>{n.title}</strong>
                  <StatusBadge
                    status={
                      n.delivery_status === 'sent_external' ||
                      n.delivery_status === 'delivered_in_app'
                        ? 'ok'
                        : n.delivery_status === 'failed'
                        ? 'rejected'
                        : 'pending'
                    }
                  />
                </div>
                <p style={{ margin: '6px 0', fontSize: '13.5px', color: 'var(--text-secondary)' }}>
                  {n.message}
                </p>
                <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                  Channel: <strong>{n.channel.toUpperCase()}</strong> · Status:{' '}
                  <code>{n.delivery_status}</code>
                  {n.pnr ? ` · PNR ${n.pnr}` : ''}
                </div>
                {n.delivery_detail && (
                  <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '3px' }}>
                    {n.delivery_detail}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
