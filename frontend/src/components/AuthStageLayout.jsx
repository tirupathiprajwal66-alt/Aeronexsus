import { Plane } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function AuthStageLayout({ children, maxWidth = '1040px' }) {
  return (
    <div className="auth-stage">
      {/* Attractive Airplane & Airport Control Tower Backdrop */}
      <svg
        className="auth-skyline-bg"
        viewBox="0 0 1440 720"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="flightArc" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.1" />
            <stop offset="50%" stopColor="#38bdf8" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0.9" />
          </linearGradient>
        </defs>
        {/* Radar rings */}
        <circle cx="1120" cy="210" r="140" fill="none" stroke="#22d3ee" strokeWidth="1" strokeDasharray="6 8" />
        <circle cx="1120" cy="210" r="240" fill="none" stroke="#38bdf8" strokeWidth="1" strokeDasharray="4 10" />
        {/* Curved flight path */}
        <path
          d="M 80 540 Q 540 240 1160 150"
          fill="none"
          stroke="url(#flightArc)"
          strokeWidth="3"
          strokeDasharray="10 8"
        />
        {/* Ascending Aircraft Silhouette */}
        <g transform="translate(1135, 118) rotate(-14) scale(2.4)" fill="#e0f2fe">
          <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z" />
        </g>
        {/* Airport Terminal & ATC Tower Silhouette */}
        <path
          d="M0 645 L140 645 L140 610 L360 595 L380 645 L510 645 L520 515 L505 515 L505 492 L565 492 L565 515 L550 515 L560 645 L820 645 L840 605 L1080 605 L1100 645 L1440 645 L1440 720 L0 720 Z"
          fill="#020813"
        />
        {/* Runway approach lights */}
        {[120, 220, 320, 420, 660, 760, 900, 1020, 1160, 1280].map((x) => (
          <circle key={x} cx={x} cy="672" r="3.5" fill="#22d3ee" />
        ))}
      </svg>

      <div className="auth-content-wrap" style={{ maxWidth }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '20px',
            flexWrap: 'wrap',
            gap: '10px',
          }}
        >
          <Link
            to="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '10px',
              color: '#ffffff',
              fontWeight: 800,
              fontSize: '20px',
            }}
          >
            <span
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '10px',
                background: 'linear-gradient(135deg, #22d3ee, #0284c7)',
                color: '#061326',
                display: 'grid',
                placeItems: 'center',
              }}
            >
              <Plane size={19} />
            </span>
            <span>AeroNexus</span>
          </Link>

          <span
            className="badge"
            style={{
              background: 'rgba(34, 211, 238, 0.16)',
              color: '#67e8f9',
              border: '1px solid rgba(34, 211, 238, 0.35)',
            }}
          >
            HYD · BOM · VTZ OPERATIONS PORTAL
          </span>
        </div>

        {children}
      </div>
    </div>
  );
}
