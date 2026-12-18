import { Eye, EyeOff, LogIn } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AuthStageLayout } from '../components';
import { useAero } from '../hooks/useAeroContext';

export default function LoginPage() {
  const { user, loginUser } = useAero();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTarget = location.state?.from || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await loginUser(email, password, rememberMe);
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const quickFillDemo = (demoEmail, demoPassword) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError('');
  };

  return (
    <AuthStageLayout maxWidth="520px">
      <div className="auth-glass-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
          <h1 style={{ margin: 0, fontSize: '24px', fontWeight: 800 }}>Login to AeroNexus</h1>
          <Link to="/register" style={{ fontSize: '13px', color: 'var(--cyan-600)', fontWeight: 600 }}>
            Create Account
          </Link>
        </div>
        <p style={{ margin: '0 0 16px', fontSize: '13.5px', color: 'var(--text-secondary)' }}>
          Sign in with your registered email address and password to enter your dashboard.
        </p>

        <div className="alert alert-info" style={{ fontSize: '12px' }}>
          <div>
            <strong>Demo Test Accounts:</strong>
            <div style={{ marginTop: '6px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => quickFillDemo('ops.admin@demo.aeronexus.local', 'Admin@123')}
              >
                Demo Admin
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => quickFillDemo('aarav.sharma@demo.aeronexus.local', 'Passenger@123')}
              >
                Demo Passenger
              </button>
            </div>
          </div>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '14px' }}>
          <div className="form-field">
            <label>Registered Email Address</label>
            <input
              className="input"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>

          <div className="form-field">
            <label>Password</label>
            <div style={{ position: 'relative' }}>
              <input
                className="input"
                type={showPass ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                style={{ paddingRight: '38px' }}
              />
              <button
                type="button"
                onClick={() => setShowPass((p) => !p)}
                aria-label="Toggle password visibility"
                style={{
                  position: 'absolute',
                  right: '8px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  color: 'var(--text-muted)',
                }}
              >
                {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '13px' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
              />
              Remember Me
            </label>

            <Link to="/forgot-password" style={{ color: 'var(--cyan-600)', fontWeight: 600 }}>
              Forgot Password?
            </Link>
          </div>

          <button className="btn btn-cyan" type="submit" disabled={submitting} style={{ padding: '12px' }}>
            <LogIn size={16} /> {submitting ? 'Signing In...' : 'Login'}
          </button>
        </form>
      </div>
    </AuthStageLayout>
  );
}
