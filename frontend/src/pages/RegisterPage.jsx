import { Eye, EyeOff, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { AuthStageLayout } from '../components';
import { useAero } from '../hooks/useAeroContext';

export default function RegisterPage() {
  const { user, registerUser } = useAero();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    mobile_number: '',
    password: '',
    confirm_password: '',
    agree_terms: false,
  });
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (user) {
    return <Navigate to={user.email_verified ? '/dashboard' : '/verify-email'} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!form.agree_terms) {
      setError('Please agree to the Terms and Conditions to create your account.');
      return;
    }
    if (!form.password) {
      setError('Please enter a password.');
      return;
    }
    if (form.password !== form.confirm_password) {
      setError('Password and Confirm Password do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await registerUser(form);
      navigate('/verify-email');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthStageLayout maxWidth="600px">
      <div className="auth-glass-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
          <h1 style={{ margin: 0, fontSize: '24px', fontWeight: 800 }}>Create AeroNexus Account</h1>
          <Link to="/login" style={{ fontSize: '13px', color: 'var(--cyan-600)', fontWeight: 600 }}>
            Already registered? Login
          </Link>
        </div>
        <p style={{ margin: '0 0 18px', fontSize: '13.5px', color: 'var(--text-secondary)' }}>
          Register with your email address to create your AeroNexus profile and access flight recovery tools.
        </p>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '12px' }}>
          <div className="form-field">
            <label>Full Name *</label>
            <input
              className="input"
              required
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              placeholder="e.g., Sireesha Rao"
            />
          </div>

          <div className="form-grid">
            <div className="form-field">
              <label>Email Address *</label>
              <input
                className="input"
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="you@example.com"
              />
            </div>

            <div className="form-field">
              <label>Mobile Number (Optional)</label>
              <input
                className="input"
                type="tel"
                value={form.mobile_number}
                onChange={(e) => setForm({ ...form, mobile_number: e.target.value })}
                placeholder="+91 98765 43210"
              />
            </div>
          </div>

          <div className="form-grid">
            <div className="form-field">
              <label>Password *</label>
              <div style={{ position: 'relative' }}>
                <input
                  className="input"
                  type={showPass ? 'text' : 'password'}
                  required
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="Enter a password"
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

            <div className="form-field">
              <label>Confirm Password *</label>
              <input
                className="input"
                type={showPass ? 'text' : 'password'}
                required
                value={form.confirm_password}
                onChange={(e) => setForm({ ...form, confirm_password: e.target.value })}
                placeholder="Re-enter password"
              />
            </div>
          </div>

          <label
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '8px',
              fontSize: '13px',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={form.agree_terms}
              onChange={(e) => setForm({ ...form, agree_terms: e.target.checked })}
              style={{ marginTop: '3px' }}
            />
            <span>
              I agree to the AeroNexus Terms &amp; Conditions and understand that demo aviation data is
              displayed when external airline APIs are unconfigured.
            </span>
          </label>

          <button className="btn btn-cyan" type="submit" disabled={submitting} style={{ padding: '12px' }}>
            <UserPlus size={16} /> {submitting ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>
      </div>
    </AuthStageLayout>
  );
}
