import { Lock, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../components';
import { useAero } from '../hooks/useAeroContext';

export default function AuthPage() {
  const { user, loginUser, registerUser, logoutUser } = useAero();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({
    username: '',
    email: '',
    full_name: '',
    password: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const logged = await loginUser(form.username, form.password);
        navigate(logged.role === 'admin' ? '/dashboard' : '/rebooking');
      } else {
        await registerUser(form);
        navigate('/rebooking');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const quickFillDemo = (username, password) => {
    setMode('login');
    setForm((prev) => ({ ...prev, username, password }));
    setError('');
  };

  return (
    <div style={{ maxWidth: '520px', margin: '0 auto' }}>
      <PageHeader
        title="Login & Registration"
        subtitle="Role-based access for Airport Operations Admins and Passengers."
        badge="AUTH"
      />

      {user ? (
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Currently Signed In</h3>
          <p style={{ color: 'var(--text-secondary)' }}>
            Signed in as <strong>{user.full_name}</strong> (<code>@{user.username}</code>) with role{' '}
            <span className="badge badge-cyan">{user.role}</span>.
          </p>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button
              className="btn btn-primary"
              onClick={() => navigate(user.role === 'admin' ? '/dashboard' : '/rebooking')}
            >
              Go to Workspace
            </button>
            <button className="btn btn-danger" onClick={logoutUser}>
              Sign Out
            </button>
          </div>
        </div>
      ) : (
        <div className="card">
          <div style={{ display: 'flex', gap: '10px', marginBottom: '18px' }}>
            <button
              type="button"
              className={`btn ${mode === 'login' ? 'btn-primary' : ''}`}
              onClick={() => {
                setMode('login');
                setError('');
              }}
            >
              <Lock size={15} /> Sign In
            </button>
            <button
              type="button"
              className={`btn ${mode === 'register' ? 'btn-primary' : ''}`}
              onClick={() => {
                setMode('register');
                setError('');
              }}
            >
              <UserPlus size={15} /> Register Passenger
            </button>
          </div>

          <div className="alert alert-info" style={{ fontSize: '12.5px' }}>
            <div>
              <strong>Quick Demo Accounts:</strong>
              <div style={{ marginTop: '6px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => quickFillDemo('admin', 'Admin@123')}
                >
                  Fill Admin (admin / Admin@123)
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => quickFillDemo('aarav', 'Passenger@123')}
                >
                  Fill Passenger (aarav / Passenger@123)
                </button>
              </div>
            </div>
          </div>

          {error && <div className="alert alert-error">{error}</div>}

          <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '12px' }}>
            <div className="form-field">
              <label>{mode === 'login' ? 'Username or Email' : 'Username'}</label>
              <input
                className="input"
                required
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                placeholder="e.g., admin or aarav"
              />
            </div>

            {mode === 'register' && (
              <>
                <div className="form-field">
                  <label>Full Name</label>
                  <input
                    className="input"
                    required
                    value={form.full_name}
                    onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                    placeholder="e.g., Kavya Rao"
                  />
                </div>
                <div className="form-field">
                  <label>Email</label>
                  <input
                    className="input"
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="name@example.com"
                  />
                </div>
              </>
            )}

            <div className="form-field">
              <label>Password</label>
              <input
                className="input"
                type="password"
                required
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Minimum 6 characters"
              />
            </div>

            <button className="btn btn-cyan" type="submit" disabled={submitting}>
              {submitting
                ? 'Authenticating...'
                : mode === 'login'
                ? 'Sign In to AeroNexus'
                : 'Create Passenger Account'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
