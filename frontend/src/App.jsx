import { useCallback, useEffect, useState } from 'react';
import { Layout } from './components/layout/Layout.jsx';
import { MatchCentrePage } from './pages/MatchCentrePage.jsx';
import { fetchHealth } from './services/api.js';

export default function App() {
  const [activeTab, setActiveTab] = useState('match-centre');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [apiStatus, setApiStatus] = useState('checking');

  const checkHealth = useCallback(async () => {
    setLoading(true);
    setError('');
    setApiStatus('checking');

    try {
      const data = await fetchHealth();
      if (data?.status === 'ok') {
        setApiStatus('ok');
      } else {
        throw new Error('Unexpected health response from backend');
      }
    } catch (err) {
      setApiStatus('error');
      setError(err instanceof Error ? err.message : 'Failed to reach backend API');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkHealth();
  }, [checkHealth]);

  return (
    <Layout activeTab={activeTab} onSelectTab={setActiveTab} apiStatus={apiStatus}>
      <MatchCentrePage
        activeTab={activeTab}
        loading={loading}
        error={error}
        onRetry={checkHealth}
      />
    </Layout>
  );
}
