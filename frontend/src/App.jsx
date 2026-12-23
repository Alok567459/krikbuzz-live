import { useCallback, useEffect, useMemo, useState } from 'react';
import { Layout } from './components/layout/Layout.jsx';
import { useMatchSocket } from './hooks/useMatchSocket.js';
import { MatchCentrePage } from './pages/MatchCentrePage.jsx';
import { fetchHealth, fetchMatches } from './services/api.js';

const AUTH_STORAGE_KEY = 'krikbuzz_auth';

function loadStoredAuth() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState('match-centre');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [apiStatus, setApiStatus] = useState('checking');
  const [activeMatch, setActiveMatch] = useState(null);
  const [auth, setAuth] = useState(loadStoredAuth);

  const handleAuthSuccess = useCallback((authData) => {
    setAuth(authData);
    try {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(authData));
    } catch {
      // ignore storage quota errors
    }
  }, []);

  const handleLogout = useCallback(() => {
    setAuth(null);
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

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
      const matches = matchesData?.matches ?? [];
      const demoOrFirst = matches.find((m) => m.id === 'demo') || matches[0] || null;
      setActiveMatch(demoOrFirst);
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
    <Layout activeTab={activeTab} onSelectTab={setActiveTab} apiStatus={apiStatus}>
      <MatchCentrePage
        activeTab={activeTab}
        loading={loading}
        error={error}
        onRetry={loadInitialData}
        match={activeMatch}
        scoreboard={scoreboard}
        balls={balls}
        chatEvents={chatEvents}
        wsStatus={wsStatus}
        wsError={wsError}
        lastSeq={lastSeq}
        auth={auth}
        onAuthSuccess={handleAuthSuccess}
        onLogout={handleLogout}
      />
    </Layout>
  );
}
