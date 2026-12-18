import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthStageLayout } from './components';
import { AeroProvider, useAero } from './hooks/useAeroContext';
import { AppLayout } from './layouts';
import {
  AdminDashboardPage,
  AgentMonitoringPage,
  BaggageManagementPage,
  CrewManagementPage,
  FlightManagementPage,
  FlightMapPage,
  ForgotPasswordPage,
  GateManagementPage,
  LiveFlightMonitoringPage,
  LoginPage,
  PassengerManagementPage,
  PassengerNotificationsPage,
  ProfilePage,
  QrCheckinPage,
  RebookingAssistancePage,
  RecoveryPlanningPage,
  RegisterPage,
  ReportsAuditPage,
  SettingsPage,
  VerifyEmailPage,
  WelcomePage,
} from './pages';

function ProtectedRoute({ children }) {
  const { user, authLoading } = useAero();
  const location = useLocation();

  if (authLoading) {
    return (
      <AuthStageLayout maxWidth="440px">
        <div className="auth-glass-card" style={{ textAlign: 'center' }}>
          <h2 style={{ margin: '0 0 8px' }}>Verifying Session...</h2>
          <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '14px' }}>
            Checking your AeroNexus security token.
          </p>
        </div>
      </AuthStageLayout>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />;
  }

  return children;
}

export default function App() {
  return (
    <AeroProvider>
      <BrowserRouter>
        <Routes>
          {/* Public First-Time & Auth Routes */}
          <Route path="/" element={<WelcomePage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/auth" element={<Navigate to="/login" replace />} />

          {/* Protected AeroNexus Dashboard & Operations Routes */}
          <Route
            element={
              <ProtectedRoute>
                <AppLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/dashboard" element={<AdminDashboardPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/flights/live" element={<LiveFlightMonitoringPage />} />
            <Route path="/map" element={<FlightMapPage />} />
            <Route path="/flights/manage" element={<FlightManagementPage />} />
            <Route path="/passengers" element={<PassengerManagementPage />} />
            <Route path="/gates" element={<GateManagementPage />} />
            <Route path="/baggage" element={<BaggageManagementPage />} />
            <Route path="/crew" element={<CrewManagementPage />} />
            <Route path="/agents" element={<AgentMonitoringPage />} />
            <Route path="/recovery" element={<RecoveryPlanningPage />} />
            <Route path="/notifications" element={<PassengerNotificationsPage />} />
            <Route path="/rebooking" element={<RebookingAssistancePage />} />
            <Route path="/passenger-portal" element={<RebookingAssistancePage />} />
            <Route path="/qr-checkin" element={<QrCheckinPage />} />
            <Route path="/reports" element={<ReportsAuditPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AeroProvider>
  );
}
