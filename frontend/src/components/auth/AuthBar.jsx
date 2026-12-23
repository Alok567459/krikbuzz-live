import { useState } from 'react';
import { login, signup } from '../../services/api.js';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { Card } from '../ui/Card.jsx';

export function AuthBar({ user, onAuthSuccess, onLogout }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (user) {
    return (
      <Card className="flex flex-wrap items-center justify-between gap-3 py-3">
        <div className="flex items-center gap-2.5 text-sm">
          <span className="text-slate-400">Signed in as</span>
          <span className="font-semibold text-white">{user.name}</span>
          <Badge variant={user.role === 'admin' ? 'warning' : 'success'}>{user.role}</Badge>
        </div>
        <Button variant="secondary" onClick={onLogout}>
          Sign Out
        </Button>
      </Card>
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const data =
        mode === 'signup'
          ? await signup({ name, email, password })
          : await login({ email, password });
      onAuthSuccess(data);
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-white">
          {mode === 'login' ? 'Sign In to Play Predictions' : 'Create Fan Account'}
        </h3>
        <button
          type="button"
          onClick={() => {
            setMode((m) => (m === 'login' ? 'signup' : 'login'));
            setError('');
          }}
          className="text-xs font-medium text-emerald-400 hover:text-emerald-300"
        >
          {mode === 'login' ? 'Need an account? Sign up' : 'Already have an account? Sign in'}
        </button>
      </div>

      <form onSubmit={handleSubmit} className="grid gap-2.5 sm:grid-cols-4">
        {mode === 'signup' ? (
          <input
            type="text"
            required
            placeholder="Your name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
          />
        ) : null}

        <input
          type="email"
          required
          placeholder="Email address"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
        />

        <input
          type="password"
          required
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
        />

        <Button type="submit" disabled={submitting}>
          {submitting ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Sign Up'}
        </Button>
      </form>

      {mode === 'signup' ? (
        <p className="text-xs text-slate-400">
          Password must be at least 8 characters and include at least one number (e.g.{' '}
          <code className="text-slate-300">fan12345</code>).
        </p>
      ) : null}

      {error ? <p className="text-xs text-rose-400">{error}</p> : null}
    </Card>
  );
}
