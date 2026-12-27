import { useCallback, useEffect, useMemo, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/auth/ProtectedRoute.jsx';
import { Layout } from './components/layout/Layout.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { useMatchSocket } from './hooks/useMatchSocket.js';
import { AdminPage } from './pages/AdminPage.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { MatchCentrePage } from './pages/MatchCentrePage.jsx';
import { ProfilePage } from './pages/ProfilePage.jsx';
import { SignupPage } from './pages/SignupPage.jsx';
import { fetchHealth, fetchMatches } from './services/api.js';

const OFFLINE_CACHE_KEY = 'krikbuzz_offline_cache';

function loadOfflineCache() {
  try {
    const raw = localStorage.getItem(OFFLINE_CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function AppRoutes() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [apiStatus, setApiStatus] = useState('checking');
  const [matches, setMatches] = useState([]);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [offlineCache, setOfflineCache] = useState(loadOfflineCache);

  const loadInitialData = useCallback(async () => {
    setLoading(true);
    setError('');
    setApiStatus('checking');

    try {
      const healthData = await fetchHealth();
      if (healthData?.status !== 'ok') {
        throw new Error('Unexpected health response from backend');
      }
      setApiStatus('ok');

      const matchesData = await fetchMatches();
      const loadedMatches = matchesData?.matches ?? [];
      setMatches(loadedMatches);
    } catch (err) {
      setApiStatus('error');
      const cached = loadOfflineCache();
      if (cached?.matches?.length) {
        setMatches(cached.matches);
        setOfflineCache(cached);
        setError('');
      } else {
        setError(err instanceof Error ? err.message : 'Failed to reach backend API');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Listen to browser online/offline transitions and resync when connectivity returns
  useEffect(() => {
    function handleOnline() {
      setIsOnline(true);
      loadInitialData();
    }
    function handleOffline() {
      setIsOnline(false);
    }

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [loadInitialData]);

  const activeMatch = useMemo(
    () => matches.find((m) => m.id === 'demo') || matches[0] || null,
    [matches]
  );

  const initialScoreboard = useMemo(() => {
    if (!activeMatch?.innings?.length) return null;
    return (
      activeMatch.innings.find((inn) => inn.inningsNumber === activeMatch.currentInnings) ||
      activeMatch.innings[0]
    );
  }, [activeMatch]);

  const {
    balls,
    chatEvents,
    inningsSummaries,
    scoreboard,
    status: wsStatus,
    error: wsError,
    lastSeq,
  } = useMatchSocket(activeMatch?.id, { initialSeq: 0, initialScoreboard });

  // Persist last synchronized scorecard & match snapshot for offline PWA viewing
  useEffect(() => {
    if (!activeMatch || apiStatus !== 'ok') return;
    const snapshot = {
      matches,
      scoreboard: scoreboard ?? initialScoreboard,
      lastSeq,
      syncedAt: new Date().toISOString(),
    };
    setOfflineCache(snapshot);
    try {
      localStorage.setItem(OFFLINE_CACHE_KEY, JSON.stringify(snapshot));
    } catch {
      // ignore storage quota errors
    }
  }, [matches, activeMatch, scoreboard, initialScoreboard, lastSeq, apiStatus]);

  const isStale = !isOnline || apiStatus === 'error';
  const effectiveScoreboard =
    scoreboard ?? (isStale ? offlineCache?.scoreboard : initialScoreboard);
  const effectiveLastSeq = lastSeq || (isStale ? offlineCache?.lastSeq ?? 0 : 0);

  return (
    <Layout apiStatus={apiStatus}>
      <Routes>
        <Route
          path="/"
          element={
            <DashboardPage
              loading={loading}
              error={error}
              onRetry={loadInitialData}
              matches={matches}
              activeMatch={activeMatch}
              scoreboard={effectiveScoreboard}
              balls={balls}
              wsStatus={wsStatus}
              lastSeq={effectiveLastSeq}
              isStale={isStale}
              lastSyncedAt={offlineCache?.syncedAt}
            />
          }
        />
        <Route
          path="/matches/:id"
          element={
            <MatchCentrePage
              loading={loading}
              error={error}
              onRetry={loadInitialData}
              matches={matches}
              scoreboard={effectiveScoreboard}
              balls={balls}
              chatEvents={chatEvents}
              inningsSummaries={inningsSummaries}
              wsStatus={wsStatus}
              wsError={wsError}
              lastSeq={effectiveLastSeq}
              isStale={isStale}
              lastSyncedAt={offlineCache?.syncedAt}
            />
          }
        />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <ProfilePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute requiredRole="admin">
              <AdminPage />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}
