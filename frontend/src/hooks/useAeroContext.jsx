import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api, getStoredToken, setStoredToken } from '../services/api';

const AeroContext = createContext(null);

export function AeroProvider({ children }) {
  const [theme, setTheme] = useState(
    () => localStorage.getItem('aeronexus_theme') || 'light'
  );
  const [selectedAirport, setSelectedAirport] = useState('');
  const [autoRefreshSeconds, setAutoRefreshSeconds] = useState(30);
  const [health, setHealth] = useState(null);
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(() => Boolean(getStoredToken()));
  const [pendingVerification, setPendingVerification] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [notificationsSeenAt, setNotificationsSeenAt] = useState(0);

  // Live Device GPS Location Tracking State
  const [userLocation, setUserLocation] = useState(null);
  const [locationTrail, setLocationTrail] = useState([]);
  const [locationStatus, setLocationStatus] = useState('idle'); // idle, requesting, tracking, denied, unavailable
  const [locationError, setLocationError] = useState('');
  const watchIdRef = useRef(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('aeronexus_theme', theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const pushToast = useCallback((message, type = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const refreshNotifications = useCallback(async () => {
    try {
      const res = await api.getNotifications();
      setNotifications(
        (res.notifications || []).map((n) => ({
          ...n,
          time: n.created_at ? new Date(n.created_at).toLocaleTimeString() : 'Just now',
          read: n.created_at
            ? new Date(n.created_at).getTime() <= notificationsSeenAt
            : false,
        }))
      );
    } catch {
      // ignore transient unreachable API
    }
  }, [notificationsSeenAt]);

  const addNotification = useCallback(
    async (payload) => {
      const res = await api.sendNotification(payload);
      await refreshNotifications();
      return res.notification;
    },
    [refreshNotifications]
  );

  const markAllNotificationsRead = useCallback(() => {
    setNotificationsSeenAt(Date.now());
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const refreshHealth = useCallback(async () => {
    try {
      const data = await api.getHealth();
      setHealth(data);
    } catch {
      setHealth({ status: 'offline', database: 'unreachable', data_mode: 'DEMO_DATA' });
    }
  }, []);

  useEffect(() => {
    refreshHealth();
    refreshNotifications();
    if (getStoredToken()) {
      setAuthLoading(true);
      api
        .getMe()
        .then((res) => setUser(res.user))
        .catch(() => {
          setStoredToken('');
          setUser(null);
        })
        .finally(() => setAuthLoading(false));
    } else {
      setAuthLoading(false);
    }
  }, [refreshHealth, refreshNotifications]);

  const loginUser = useCallback(
    async (emailOrUsername, password, rememberMe = false) => {
      const res = await api.login({
        email: emailOrUsername,
        password,
        remember_me: rememberMe,
      });
      setStoredToken(res.token, rememberMe);
      setUser(res.user);
      pushToast(`Welcome back, ${res.user.full_name}!`, 'success');
      return res.user;
    },
    [pushToast]
  );

  const registerUser = useCallback(
    async (form) => {
      const res = await api.register(form);
      setStoredToken(res.token, false);
      setUser(res.user);
      setPendingVerification({
        email: res.user.email,
        ...(res.verification || {}),
      });
      pushToast(`Account created for ${res.user.full_name}!`, 'success');
      return res;
    },
    [pushToast]
  );

  const verifyEmailCode = useCallback(
    async (payload) => {
      const res = await api.verifyEmail(payload);
      setUser((prev) => (prev && prev.email === res.user.email ? res.user : res.user));
      setPendingVerification(null);
      pushToast('Email verified successfully!', 'success');
      return res;
    },
    [pushToast]
  );

  const updateUserProfile = useCallback(
    async (payload) => {
      const res = await api.updateProfile(payload);
      setUser(res.user);
      pushToast('Profile updated.', 'success');
      return res.user;
    },
    [pushToast]
  );

  const logoutUser = useCallback(async () => {
    try {
      if (getStoredToken()) {
        await api.logout();
      }
    } catch {
      // still clear client session cleanly
    } finally {
      setStoredToken('');
      setUser(null);
      setPendingVerification(null);
      pushToast('Signed out securely.');
    }
  }, [pushToast]);

  const stopLocationTracking = useCallback(() => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setLocationStatus('idle');
    pushToast('Live location tracking stopped.');
  }, [pushToast]);

  const startLocationTracking = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setLocationStatus('unavailable');
      setLocationError('Your browser does not support GPS location access.');
      return;
    }
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }

    setLocationError('');
    setLocationStatus('requesting');

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const fix = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracyMeters: Math.round(pos.coords.accuracy || 0),
          heading: pos.coords.heading,
          speedMps: pos.coords.speed,
          altitudeMeters: pos.coords.altitude,
          timestamp: new Date(pos.timestamp || Date.now()).toISOString(),
        };
        setUserLocation(fix);
        setLocationStatus('tracking');
        setLocationError('');
        setLocationTrail((prev) => {
          const last = prev[prev.length - 1];
          if (
            last &&
            Math.abs(last[0] - fix.latitude) < 0.00005 &&
            Math.abs(last[1] - fix.longitude) < 0.00005
          ) {
            return prev;
          }
          return [...prev.slice(-49), [fix.latitude, fix.longitude]];
        });
      },
      (err) => {
        if (err.code === 1) {
          setLocationStatus('denied');
          setLocationError(
            'Location permission was denied. Click the lock/location icon in your browser address bar to Allow Location Access.'
          );
        } else if (err.code === 2) {
          setLocationStatus('unavailable');
          setLocationError('GPS position is currently unavailable on this device.');
        } else {
          setLocationStatus('unavailable');
          setLocationError('Location request timed out. Please try again.');
        }
      },
      {
        enableHighAccuracy: true,
        maximumAge: 3000,
        timeout: 15000,
      }
    );
  }, []);

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  return (
    <AeroContext.Provider
      value={{
        theme,
        toggleTheme,
        selectedAirport,
        setSelectedAirport,
        autoRefreshSeconds,
        setAutoRefreshSeconds,
        health,
        refreshHealth,
        user,
        authLoading,
        pendingVerification,
        setPendingVerification,
        loginUser,
        registerUser,
        verifyEmailCode,
        updateUserProfile,
        logoutUser,
        userLocation,
        locationTrail,
        locationStatus,
        locationError,
        startLocationTracking,
        stopLocationTracking,
        toasts,
        pushToast,
        dismissToast,
        notifications,
        refreshNotifications,
        addNotification,
        markAllNotificationsRead,
      }}
    >
      {children}
    </AeroContext.Provider>
  );
}

export function useAero() {
  const ctx = useContext(AeroContext);
  if (!ctx) {
    throw new Error('useAero must be used inside AeroProvider');
  }
  return ctx;
}
