import {
  Activity,
  Bell,
  Bot,
  Briefcase,
  ClipboardList,
  Compass,
  FileText,
  LayoutDashboard,
  LogIn,
  LogOut,
  Map as MapIcon,
  Menu,
  Moon,
  Navigation,
  Plane,
  QrCode,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sun,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAero } from '../hooks/useAeroContext';

const NAV_SECTIONS = [
  {
    label: 'Overview',
    items: [
      { to: '/dashboard', label: 'Home Dashboard', icon: LayoutDashboard },
      { to: '/profile', label: 'My Profile', icon: UserIcon },
    ],
  },
  {
    label: 'Airport Operations',
    items: [
      { to: '/flights/live', label: 'Live Flight Monitoring', icon: Activity },
      { to: '/map', label: 'Flight Tracking Map', icon: MapIcon },
      { to: '/flights/manage', label: 'Flight Management', icon: Plane },
      { to: '/passengers', label: 'Passenger Management', icon: Users },
      { to: '/gates', label: 'Gate Management', icon: Compass },
      { to: '/baggage', label: 'Baggage Management', icon: Briefcase },
      { to: '/crew', label: 'Crew Management', icon: ShieldCheck },
    ],
  },
  {
    label: 'AI & Recovery',
    items: [
      { to: '/agents', label: 'AI Agent Monitoring', icon: Bot },
      { to: '/recovery', label: 'Recovery Planning', icon: ClipboardList },
    ],
  },
  {
    label: 'Passenger Portal',
    items: [
      { to: '/notifications', label: 'Passenger Notifications', icon: Bell },
      { to: '/rebooking', label: 'Passenger Portal & Rebooking', icon: RefreshCw },
      { to: '/qr-checkin', label: 'QR Check-in', icon: QrCode },
    ],
  },
  {
    label: 'Governance & System',
    items: [
      { to: '/reports', label: 'Reports & Audit Logs', icon: FileText },
      { to: '/settings', label: 'Settings & API Config', icon: Settings },
    ],
  },
];

export default function AppLayout() {
  const {
    theme,
    toggleTheme,
    selectedAirport,
    setSelectedAirport,
    health,
    user,
    logoutUser,
    userLocation,
    locationStatus,
    startLocationTracking,
    stopLocationTracking,
    toasts,
    dismissToast,
    notifications,
    markAllNotificationsRead,
  } = useAero();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const navigate = useNavigate();

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="shell">
      <div
        className={`sidebar-backdrop ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <Link to="/" className="sidebar-logo" onClick={() => setSidebarOpen(false)}>
            <span className="sidebar-logo-icon">
              <Plane size={18} />
            </span>
            <div>
              <div>AeroNexus</div>
              <div style={{ fontSize: '10.5px', color: '#38bdf8', fontWeight: 600 }}>
                OCC &amp; RECOVERY
              </div>
            </div>
          </Link>
          <button
            className="mobile-menu-btn"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
          >
            <X size={16} />
          </button>
        </div>

        <div style={{ paddingBottom: '20px' }}>
          {NAV_SECTIONS.map((section) => (
            <div key={section.label} className="sidebar-section">
              <div className="sidebar-section-label">{section.label}</div>
              {section.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                    onClick={() => setSidebarOpen(false)}
                  >
                    <Icon size={16} />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          ))}
        </div>
      </aside>

      <div className="shell-main">
        <header className="topbar">
          <div className="topbar-group">
            <button
              className="mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={18} /> Menu
            </button>

            <select
              className="topbar-select"
              aria-label="Filter Airport"
              value={selectedAirport}
              onChange={(e) => setSelectedAirport(e.target.value)}
            >
              <option value="">All Airports (Global &amp; India)</option>
              <option value="HYD">HYD — Hyderabad</option>
              <option value="BOM">BOM — Mumbai</option>
              <option value="VTZ">VTZ — Visakhapatnam</option>
              <option value="DEL">DEL — New Delhi</option>
              <option value="BLR">BLR — Bengaluru</option>
              <option value="MAA">MAA — Chennai</option>
              <option value="CCU">CCU — Kolkata</option>
              <option value="DXB">DXB — Dubai</option>
              <option value="SIN">SIN — Singapore</option>
              <option value="LHR">LHR — London Heathrow</option>
            </select>

            <span
              className="badge"
              style={{
                background:
                  health?.status === 'ok'
                    ? 'rgba(34, 197, 94, 0.2)'
                    : 'rgba(239, 68, 68, 0.25)',
                color: health?.status === 'ok' ? '#86efac' : '#fca5a5',
              }}
            >
              API: {health?.status === 'ok' ? 'Connected' : 'Checking'} · DEMO DATA
            </span>
          </div>

          <div className="topbar-group">
            <button
              className="btn btn-sm"
              style={{
                background:
                  locationStatus === 'tracking'
                    ? 'rgba(34, 197, 94, 0.22)'
                    : 'rgba(255,255,255,0.1)',
                color: locationStatus === 'tracking' ? '#86efac' : '#ffffff',
                borderColor:
                  locationStatus === 'tracking'
                    ? 'rgba(34, 197, 94, 0.45)'
                    : 'rgba(255,255,255,0.2)',
              }}
              onClick={() => {
                if (locationStatus === 'tracking') {
                  stopLocationTracking();
                } else {
                  startLocationTracking();
                  navigate('/map');
                }
              }}
              title={
                userLocation
                  ? `GPS: ${userLocation.latitude.toFixed(4)}, ${userLocation.longitude.toFixed(4)}`
                  : 'Enable live GPS location tracking'
              }
            >
              <Navigation size={14} />
              <span>{locationStatus === 'tracking' ? 'GPS Live' : 'Track GPS'}</span>
            </button>

            <div className="popover-wrap">
              <button
                className="btn btn-sm"
                style={{
                  background: 'rgba(255,255,255,0.1)',
                  color: '#fff',
                  borderColor: 'rgba(255,255,255,0.2)',
                }}
                onClick={() => {
                  setNotifOpen((prev) => !prev);
                  markAllNotificationsRead();
                }}
                aria-label="Notifications"
              >
                <Bell size={15} />
                <span>{unreadCount > 0 ? unreadCount : 'Alerts'}</span>
              </button>

              {notifOpen && (
                <div className="popover-menu">
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: '8px',
                    }}
                  >
                    <strong>Operational Alerts</strong>
                    <Link
                      to="/notifications"
                      style={{ fontSize: '12px', color: 'var(--cyan-600)' }}
                      onClick={() => setNotifOpen(false)}
                    >
                      View all
                    </Link>
                  </div>
                  <div style={{ display: 'grid', gap: '8px', maxHeight: '260px', overflowY: 'auto' }}>
                    {notifications.slice(0, 4).map((n) => (
                      <div
                        key={n.id}
                        style={{
                          padding: '8px',
                          borderRadius: '8px',
                          background: 'var(--bg-surface-alt)',
                          fontSize: '12.5px',
                        }}
                      >
                        <div style={{ fontWeight: 700 }}>{n.title}</div>
                        <div style={{ color: 'var(--text-secondary)', marginTop: '2px' }}>
                          {n.message}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <button
              className="btn btn-sm"
              style={{
                background: 'rgba(255,255,255,0.1)',
                color: '#fff',
                borderColor: 'rgba(255,255,255,0.2)',
              }}
              onClick={toggleTheme}
              aria-label="Toggle Dark and Light Mode"
            >
              {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
              <span>{theme === 'light' ? 'Dark' : 'Light'}</span>
            </button>

            {user ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Link
                  to="/profile"
                  style={{ fontSize: '12.5px', color: '#cbd5e1', textDecoration: 'underline' }}
                >
                  <strong>{user.full_name}</strong> ({user.role})
                </Link>
                <button
                  className="btn btn-sm"
                  style={{
                    background: 'rgba(239,68,68,0.2)',
                    color: '#fecaca',
                    borderColor: 'rgba(239,68,68,0.35)',
                  }}
                  onClick={async () => {
                    await logoutUser();
                    navigate('/');
                  }}
                >
                  <LogOut size={14} /> Logout
                </button>
              </div>
            ) : (
              <button className="btn btn-cyan btn-sm" onClick={() => navigate('/login')}>
                <LogIn size={14} /> Login
              </button>
            )}
          </div>
        </header>

        <main className="page-container">
          <Outlet />
        </main>
      </div>

      {toasts.length > 0 && (
        <div className="toast-stack">
          {toasts.map((toast) => (
            <div key={toast.id} className="toast">
              <span>{toast.message}</span>
              <button
                onClick={() => dismissToast(toast.id)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#94a3b8',
                  cursor: 'pointer',
                }}
              >
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
