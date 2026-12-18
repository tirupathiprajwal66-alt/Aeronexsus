import { KeyRound, Mail } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthStageLayout } from '../components';
import { useAero } from '../hooks/useAeroContext';
import { api } from '../services/api';

export default function ForgotPasswordPage() {
  const { pushToast } = useAero();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [demoResetOtp, setDemoResetOtp] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleRequestReset = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.forgotPassword(email);
      setDemoResetOtp(res.demo_reset_otp || '');
      setSuccess(res.message);
      setStep(2);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError('');
    if (newPassword !== confirmPassword) {
      setError('New Password and Confirm Password do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.resetPassword({
        email,
        otp,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      pushToast('Password reset successfully!', 'success');
      setSuccess(res.message);
      setTimeout(() => navigate('/login'), 1200);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthStageLayout maxWidth="520px">
      <div className="auth-glass-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
          <h1 style={{ margin: 0, fontSize: '23px', fontWeight: 800 }}>Reset Password</h1>
          <Link to="/login" style={{ fontSize: '13px', color: 'var(--cyan-600)', fontWeight: 600 }}>
            Back to Login
          </Link>
        </div>
        <p style={{ margin: '0 0 16px', fontSize: '13.5px', color: 'var(--text-secondary)' }}>
          Recover access to your AeroNexus account using your registered email address.
        </p>

        {error && <div className="alert alert-error">{error}</div>}
        {success && <div className="alert alert-success">{success}</div>}

        {step === 1 ? (
          <form onSubmit={handleRequestReset} style={{ display: 'grid', gap: '14px' }}>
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

            <button className="btn btn-cyan" type="submit" disabled={submitting} style={{ padding: '12px' }}>
              <Mail size={16} /> {submitting ? 'Sending Code...' : 'Send Password Reset Code'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleResetPassword} style={{ display: 'grid', gap: '12px' }}>
            {demoResetOtp && (
              <div className="alert alert-info" style={{ fontSize: '12.5px' }}>
                <div>
                  <strong>DEMO RESET MODE:</strong> Your 6-digit OTP is{' '}
                  <code style={{ fontWeight: 800 }}>{demoResetOtp}</code>
                  <div style={{ marginTop: '6px' }}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => setOtp(demoResetOtp)}
                    >
                      Auto-fill Reset OTP
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="form-field">
              <label>6-Digit Reset OTP</label>
              <input
                className="input"
                required
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.trim())}
                placeholder="Enter 6-digit code"
              />
            </div>

            <div className="form-field">
              <label>New Password</label>
              <input
                className="input"
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter new password"
              />
            </div>

            <div className="form-field">
              <label>Confirm New Password</label>
              <input
                className="input"
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
              />
            </div>

            <button className="btn btn-cyan" type="submit" disabled={submitting} style={{ padding: '12px' }}>
              <KeyRound size={16} /> {submitting ? 'Updating Password...' : 'Reset Password'}
            </button>
          </form>
        )}
      </div>
    </AuthStageLayout>
  );
}
