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

function AppRoutes() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [apiStatus, setApiStatus] = useState('checking');
  const [matches, setMatches] = useState([]);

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
      setMatches(matchesData?.matches ?? []);
    } catch (err) {
      setApiStatus('error');
      setError(err instanceof Error ? err.message : 'Failed to reach backend API');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInitialData();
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
    scoreboard,
    status: wsStatus,
    error: wsError,
    lastSeq,
  } = useMatchSocket(activeMatch?.id, { initialSeq: 0, initialScoreboard });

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
              scoreboard={scoreboard}
              balls={balls}
              wsStatus={wsStatus}
              lastSeq={lastSeq}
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
              scoreboard={scoreboard}
              balls={balls}
              chatEvents={chatEvents}
              wsStatus={wsStatus}
              wsError={wsError}
              lastSeq={lastSeq}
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
