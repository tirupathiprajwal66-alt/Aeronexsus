import { Calendar, LogOut, Mail, Phone, ShieldCheck, User as UserIcon } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PageHeader, StatusBadge } from '../components';
import { useAero } from '../hooks/useAeroContext';
import { api } from '../services/api';

export default function ProfilePage() {
  const { user, updateUserProfile, setPendingVerification, logoutUser, pushToast } = useAero();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [mobileNumber, setMobileNumber] = useState(user?.mobile_number || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  if (!user) return null;

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await updateUserProfile({ full_name: fullName, mobile_number: mobileNumber });
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleVerifyTrigger = async () => {
    try {
      const res = await api.resendVerification(user.email);
      setPendingVerification({ email: user.email, ...(res.verification || {}) });
      navigate('/verify-email');
    } catch (err) {
      pushToast(err.message, 'error');
    }
  };

  const handleLogout = async () => {
    await logoutUser();
    navigate('/');
  };

  return (
    <div>
      <PageHeader
        title="My AeroNexus Profile"
        subtitle="Manage your verified account details and session security."
        badge={user.role.toUpperCase()}
        actions={
          <button className="btn btn-danger" onClick={handleLogout}>
            <LogOut size={15} /> Sign Out
          </button>
        }
      />

      {error && <div className="alert alert-error">{error}</div>}

      <div className="grid-2">
        <div className="card">
          <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <UserIcon size={18} color="#06b6d4" /> Account Summary
          </h3>
          <div style={{ display: 'grid', gap: '12px', fontSize: '14px' }}>
            <div>
              <strong>Full Name:</strong> {user.full_name}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <Mail size={15} color="var(--text-muted)" />
              <strong>Email:</strong> {user.email}
              <StatusBadge status={user.email_verified ? 'ok' : 'pending'} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Phone size={15} color="var(--text-muted)" />
              <strong>Mobile:</strong> {user.mobile_number || 'Not provided'}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ShieldCheck size={15} color="var(--text-muted)" />
              <strong>Account Role:</strong> <span className="badge badge-cyan">{user.role}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Calendar size={15} color="var(--text-muted)" />
              <strong>Registered On:</strong>{' '}
              {user.created_at ? new Date(user.created_at).toLocaleString() : '-'}
            </div>

            {!user.email_verified && (
              <div className="alert alert-info" style={{ marginTop: '8px', marginBottom: 0 }}>
                <span>Your email is not yet verified.</span>
                <button className="btn btn-cyan btn-sm" onClick={handleVerifyTrigger}>
                  Verify Email Now
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0 }}>Update Profile Information</h3>
          <form onSubmit={handleSave} style={{ display: 'grid', gap: '12px' }}>
            <div className="form-field">
              <label>Full Name</label>
              <input
                className="input"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label>Mobile Number (Optional)</label>
              <input
                className="input"
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                placeholder="+91 98765 43210"
              />
            </div>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <button className="btn btn-primary" type="submit" disabled={saving}>
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
              <Link to="/forgot-password" className="btn">
                Reset Password
              </Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
