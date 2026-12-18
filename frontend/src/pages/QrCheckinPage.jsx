import { QrCode } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PageHeader, StatusBadge } from '../components';
import { useAero } from '../hooks/useAeroContext';
import { api } from '../services/api';

export default function QrCheckinPage() {
  const { pushToast } = useAero();
  const [searchParams] = useSearchParams();
  const initialPnr = (searchParams.get('pnr') || 'AX4096').toUpperCase();
  const [pnr, setPnr] = useState(initialPnr);
  const [qrResult, setQrResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadHistory = useCallback(async () => {
    try {
      const res = await api.getQrHistory();
      setHistory(res.records || []);
    } catch {
      // ignore initial empty state
    }
  }, []);

  const generateQr = useCallback(
    async (targetPnr) => {
      setLoading(true);
      setError('');
      try {
        const res = await api.generateQrCheckin(targetPnr);
        setQrResult(res);
        pushToast(`Generated demo QR check-in token for PNR ${res.booking.pnr}.`, 'success');
        loadHistory();
      } catch (err) {
        setQrResult(null);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    },
    [loadHistory, pushToast]
  );

  useEffect(() => {
    loadHistory();
    if (searchParams.get('pnr')) {
      generateQr(initialPnr);
    }
  }, [generateQr, initialPnr, loadHistory, searchParams]);

  const handleSubmit = (e) => {
    e.preventDefault();
    generateQr(pnr);
  };

  return (
    <div>
      <PageHeader
        title="QR Check-in Portal"
        subtitle="Generate scannable signed QR check-in links using the Python qrcode library."
        badge="DEMO QR REFERENCE ONLY"
      />

      <div className="alert alert-info">
        <span>
          <strong>Official Disclaimer:</strong> QR codes generated here are{' '}
          <strong>DEMO CHECK-IN REFERENCES</strong> for authorized test bookings and are{' '}
          <strong>NOT official airline boarding passes</strong>.
        </span>
      </div>

      <div className="card" style={{ marginBottom: '20px' }}>
        <form onSubmit={handleSubmit} style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <input
            className="input"
            style={{ maxWidth: '280px' }}
            placeholder="Enter PNR (e.g., AX4096)"
            value={pnr}
            onChange={(e) => setPnr(e.target.value.toUpperCase())}
            required
          />
          <button className="btn btn-primary" type="submit" disabled={loading}>
            <QrCode size={15} /> {loading ? 'Generating...' : 'Generate Demo QR Code'}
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

      <div className="grid-2">
        {qrResult && (
          <div className="card">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '14px',
              }}
            >
              <div>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)', fontWeight: 700 }}>
                  DEMO CHECK-IN REFERENCE
                </div>
                <h3 style={{ margin: '2px 0' }}>
                  {qrResult.booking.passenger?.full_name} · PNR {qrResult.booking.pnr}
                </h3>
              </div>
              <StatusBadge status={qrResult.flight?.status} />
            </div>

            <div style={{ display: 'flex', gap: '20px', alignItems: 'center', flexWrap: 'wrap' }}>
              <img
                src={qrResult.qr_image_data_url}
                alt={`Demo QR Check-in for ${qrResult.booking.pnr}`}
                style={{
                  width: '170px',
                  height: '170px',
                  borderRadius: '10px',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  padding: '6px',
                }}
              />

              <div style={{ fontSize: '13.5px', display: 'grid', gap: '6px', flex: 1 }}>
                <div>
                  Flight: <strong>{qrResult.flight?.flight_number}</strong> ({qrResult.flight?.airline})
                </div>
                <div>
                  Route: <strong>{qrResult.flight?.origin_code}</strong> →{' '}
                  <strong>{qrResult.flight?.destination_code}</strong>
                </div>
                <div>
                  Gate: <strong>{qrResult.flight?.gate_number || 'TBD'}</strong> · Seat:{' '}
                  <strong>{qrResult.booking.seat_number}</strong>
                </div>
                <div style={{ fontSize: '11.5px', wordBreak: 'break-all', color: 'var(--text-muted)' }}>
                  Signed Link: <code>{qrResult.record.checkin_url}</code>
                </div>
                <div style={{ fontSize: '11.5px', color: '#dc2626', fontWeight: 700 }}>
                  {qrResult.record.disclaimer}
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="card">
          <h3 style={{ marginTop: 0 }}>Recent QR Check-in Records ({history.length})</h3>
          {history.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: '13.5px' }}>
              Generate a demo QR code on the left to record an authorized check-in link.
            </p>
          ) : (
            <div style={{ display: 'grid', gap: '8px', maxHeight: '280px', overflowY: 'auto' }}>
              {history.map((item) => (
                <div
                  key={item.id}
                  style={{
                    padding: '10px',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-surface-alt)',
                    fontSize: '13px',
                  }}
                >
                  <div>
                    <strong>PNR {item.pnr}</strong> · Flight {item.flight_number}
                  </div>
                  <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                    {new Date(item.created_at).toLocaleString()} · DEMO ONLY
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
