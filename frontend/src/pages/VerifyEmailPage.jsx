import { CheckCircle2, MailCheck, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AuthStageLayout } from '../components';
import { useAero } from '../hooks/useAeroContext';
import { api } from '../services/api';

export default function VerifyEmailPage() {
  const { user, pendingVerification, setPendingVerification, verifyEmailCode, pushToast } = useAero();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const tokenParam = searchParams.get('token') || '';
  const [email, setEmail] = useState(
    searchParams.get('email') || pendingVerification?.email || user?.email || ''
  );
  const [otp, setOtp] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!tokenParam) return;
    setSubmitting(true);
    verifyEmailCode({ token: tokenParam })
      .then(() => {
        setSuccess('Your email address has been verified via link!');
        setTimeout(() => navigate('/dashboard'), 1200);
      })
      .catch((err) => setError(err.message))
      .finally(() => setSubmitting(false));
  }, [tokenParam, verifyEmailCode, navigate]);

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await verifyEmailCode({ email, otp });
      setSuccess('Email verified successfully! Redirecting to your AeroNexus dashboard...');
      setTimeout(() => navigate('/dashboard'), 1000);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    setError('');
    try {
      const res = await api.resendVerification(email);
      setPendingVerification({ email, ...(res.verification || {}) });
      pushToast('Verification code refreshed.', 'success');
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <AuthStageLayout maxWidth="540px">
      <div className="auth-glass-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
          <MailCheck size={24} color="#06b6d4" />
          <h1 style={{ margin: 0, fontSize: '24px', fontWeight: 800 }}>Verify Your Email</h1>
        </div>
        <p style={{ margin: '0 0 16px', fontSize: '13.5px', color: 'var(--text-secondary)' }}>
          Enter the 6-digit verification code sent to your email address (or click the verification link).
        </p>

        {pendingVerification?.verification_mode === 'DEMO_VERIFICATION' && (
          <div className="alert alert-info" style={{ fontSize: '12.5px' }}>
            <div>
              <strong>DEMO VERIFICATION MODE (Email service not configured):</strong>
              <div style={{ marginTop: '6px' }}>
                Demo OTP Code: <code style={{ fontSize: '15px', fontWeight: 800 }}>{pendingVerification.demo_otp}</code>
              </div>
              <div style={{ marginTop: '6px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setOtp(pendingVerification.demo_otp || '')}
                >
                  Auto-fill Demo OTP
                </button>
                {pendingVerification.demo_verification_link && (
                  <Link to={pendingVerification.demo_verification_link} className="btn btn-sm btn-primary">
                    Verify via Demo Link
                  </Link>
                )}
              </div>
            </div>
          </div>
        )}

        {error && <div className="alert alert-error">{error}</div>}
        {success && <div className="alert alert-success">{success}</div>}

        <form onSubmit={handleVerifyOtp} style={{ display: 'grid', gap: '12px' }}>
          <div className="form-field">
            <label>Registered Email Address</label>
            <input
              className="input"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>

          <div className="form-field">
            <label>6-Digit Verification OTP</label>
            <input
              className="input"
              required
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.trim())}
              placeholder="e.g., 482910"
            />
          </div>

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button className="btn btn-cyan" type="submit" disabled={submitting} style={{ flex: 1 }}>
              <CheckCircle2 size={16} /> {submitting ? 'Verifying...' : 'Verify Email'}
            </button>
            <button type="button" className="btn" onClick={handleResend}>
              <RefreshCw size={15} /> Resend Code
            </button>
          </div>
        </form>

        {user && (
          <div style={{ marginTop: '14px', textAlign: 'right', fontSize: '13px' }}>
            <Link to="/dashboard" style={{ color: 'var(--cyan-600)', fontWeight: 600 }}>
              Continue to Dashboard →
            </Link>
          </div>
        )}
      </div>
    </AuthStageLayout>
  );
}
