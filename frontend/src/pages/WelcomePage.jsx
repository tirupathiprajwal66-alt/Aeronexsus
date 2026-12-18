import { ArrowRight, Bot, LogIn, MapPin, ShieldCheck, UserPlus } from 'lucide-react';
import { Link, Navigate } from 'react-router-dom';
import { AuthStageLayout } from '../components';
import { useAero } from '../hooks/useAeroContext';

export default function WelcomePage() {
  const { user, authLoading } = useAero();

  if (!authLoading && user) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <AuthStageLayout>
      <div className="auth-split">
        <div style={{ paddingRight: '10px' }}>
          <span
            className="badge"
            style={{
              background: 'rgba(34, 211, 238, 0.2)',
              color: '#67e8f9',
              marginBottom: '14px',
            }}
          >
            WELCOME TO AERONEXUS · GET STARTED
          </span>
          <h1 style={{ margin: '0 0 14px', fontSize: '36px', fontWeight: 800, lineHeight: 1.18 }}>
            Intelligent Airport Disruption Management &amp; Recovery
          </h1>
          <p style={{ margin: '0 0 22px', color: '#cbd5e1', fontSize: '15.5px', lineHeight: 1.65 }}>
            Monitor live flights across <strong>Hyderabad (HYD)</strong>, <strong>Mumbai (BOM)</strong>, and{' '}
            <strong>Visakhapatnam (VTZ)</strong>, coordinate gates, baggage, and crew with six AI agents, and
            provide passengers instant rebooking &amp; QR check-in support.
          </p>

          <div style={{ display: 'grid', gap: '10px', fontSize: '14px', color: '#e2e8f0' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
              <Bot size={17} color="#22d3ee" />
              <span>6-Agent LangGraph AI recovery pipeline with human approval</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
              <MapPin size={17} color="#22d3ee" />
              <span>Live OpenSky aircraft tracking map &amp; airport weather alerts</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
              <ShieldCheck size={17} color="#22d3ee" />
              <span>Secure email registration, verification &amp; protected dashboard</span>
            </div>
          </div>
        </div>

        <div className="auth-glass-card">
          <h2 style={{ margin: '0 0 6px', fontSize: '24px', fontWeight: 800 }}>
            Get Started with AeroNexus
          </h2>
          <p style={{ margin: '0 0 22px', color: 'var(--text-secondary)', fontSize: '14px' }}>
            Sign in to access your Airport Operations &amp; Passenger Recovery Dashboard, or create a new
            verified account in seconds.
          </p>

          <div style={{ display: 'grid', gap: '12px' }}>
            <Link to="/register" className="btn btn-cyan" style={{ padding: '13px 18px', fontSize: '15px' }}>
              <UserPlus size={18} /> Create Account <ArrowRight size={16} />
            </Link>

            <Link
              to="/login"
              className="btn btn-primary"
              style={{ padding: '13px 18px', fontSize: '15px' }}
            >
              <LogIn size={18} /> Login to Existing Account
            </Link>
          </div>

          <div
            style={{
              marginTop: '20px',
              paddingTop: '16px',
              borderTop: '1px solid var(--border-color)',
              fontSize: '12.5px',
              color: 'var(--text-muted)',
              display: 'flex',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '8px',
            }}
          >
            <span>Protected Aviation Workspace</span>
            <Link to="/forgot-password" style={{ color: 'var(--cyan-600)', fontWeight: 600 }}>
              Need help signing in?
            </Link>
          </div>
        </div>
      </div>
    </AuthStageLayout>
  );
}
