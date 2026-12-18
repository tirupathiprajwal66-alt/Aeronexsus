const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

const TOKEN_STORAGE_KEY = 'aeronexus_auth_token';

export function getStoredToken() {
  return (
    localStorage.getItem(TOKEN_STORAGE_KEY) ||
    sessionStorage.getItem(TOKEN_STORAGE_KEY) ||
    ''
  );
}

export function setStoredToken(token, rememberMe = true) {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  if (!token) return;
  if (rememberMe) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
  }
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.error || `API request failed (${response.status})`);
  }
  return payload;
}

export const api = {
  // System & Auth
  getHealth: () => request('/health'),
  getConfigStatus: () => request('/system/config-status'),
  login: (credentials) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify(credentials) }),
  register: (data) =>
    request('/auth/register', { method: 'POST', body: JSON.stringify(data) }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  verifyEmail: (payload) =>
    request('/auth/verify-email', { method: 'POST', body: JSON.stringify(payload) }),
  resendVerification: (email) =>
    request('/auth/resend-verification', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  forgotPassword: (email) =>
    request('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  resetPassword: (payload) =>
    request('/auth/reset-password', { method: 'POST', body: JSON.stringify(payload) }),
  getMe: () => request('/auth/me'),
  updateProfile: (payload) =>
    request('/auth/profile', { method: 'PATCH', body: JSON.stringify(payload) }),

  // Airports & Dashboard
  getAirports: () => request('/airports'),
  getSummary: (airport = '') =>
    request(`/dashboard/summary${airport ? `?airport=${encodeURIComponent(airport)}` : ''}`),

  // Flights & World Airports
  getWorldAirports: () => request('/world-airports'),
  getLiveMonitoring: (airport = '', status = '', mode = 'auto', scope = 'global') => {
    const params = new URLSearchParams();
    if (airport) params.set('airport', airport);
    if (status) params.set('status', status);
    if (mode) params.set('mode', mode);
    if (scope) params.set('scope', scope);
    return request(`/live-monitoring?${params.toString()}`);
  },
  getFlights: (airport = '', status = '') => {
    const params = new URLSearchParams();
    if (airport) params.set('airport', airport);
    if (status) params.set('status', status);
    const qs = params.toString();
    return request(`/flights${qs ? `?${qs}` : ''}`);
  },
  createFlight: (flight) =>
    request('/flights', { method: 'POST', body: JSON.stringify(flight) }),
  updateFlight: (id, patch) =>
    request(`/flights/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),

  // Gates, Passengers, Baggage, Crew
  getGates: (airport = '') =>
    request(`/gates${airport ? `?airport=${encodeURIComponent(airport)}` : ''}`),
  updateGate: (id, patch) =>
    request(`/gates/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  getPassengers: () => request('/passengers'),
  getPassengerPortalOverview: (q = '', airport = '') => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (airport) params.set('airport', airport);
    const qs = params.toString();
    return request(`/passenger-portal/overview${qs ? `?${qs}` : ''}`);
  },
  lookupBooking: ({ pnr = '' }) => {
    const params = new URLSearchParams();
    if (pnr) params.set('pnr', pnr);
    return request(`/bookings/lookup?${params.toString()}`);
  },
  requestRebooking: (pnr, body) =>
    request(`/bookings/${encodeURIComponent(pnr)}/rebook-request`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  confirmPassengerRebooking: (pnr, flightNumber = '') =>
    request(`/bookings/${encodeURIComponent(pnr)}/confirm-rebooking`, {
      method: 'POST',
      body: JSON.stringify({ flight_number: flightNumber }),
    }),
  getBaggage: () => request('/baggage'),
  updateBaggage: (id, patch) =>
    request(`/baggage/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  getCrew: () => request('/crew'),
  updateCrew: (id, patch) =>
    request(`/crew/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),

  // Disruptions, AI Agents, Recovery Plans & Audit Logs
  getDisruptions: () => request('/disruptions'),
  getAgentRuns: (limit = 15) => request(`/agents/runs?limit=${limit}`),
  runAgents: (airport = '') =>
    request('/agents/run', { method: 'POST', body: JSON.stringify({ airport }) }),
  getRecoveryPlans: (priority = 'all') =>
    request(`/recovery-plans?priority=${encodeURIComponent(priority)}`),
  decideRecoveryPlan: (id, decision) =>
    request(`/recovery-plans/${id}/decision`, {
      method: 'PATCH',
      body: JSON.stringify({ decision }),
    }),
  getAuditLogs: (limit = 50) => request(`/audit-logs?limit=${limit}`),

  // Notifications, QR Check-in & Reports (Priority 8 & 9)
  getNotifications: (pnr = '') =>
    request(`/notifications${pnr ? `?pnr=${encodeURIComponent(pnr)}` : ''}`),
  sendNotification: (payload) =>
    request('/notifications', { method: 'POST', body: JSON.stringify(payload) }),
  generateQrCheckin: (pnr) =>
    request('/qr-checkin/generate', { method: 'POST', body: JSON.stringify({ pnr }) }),
  getQrHistory: () => request('/qr-checkin/history'),
  getReportsOverview: () => request('/reports/overview'),
  getReportCsvUrl: () => `${API_BASE}/reports/export/csv`,
  getReportPdfUrl: () => `${API_BASE}/reports/export/pdf`,
};
