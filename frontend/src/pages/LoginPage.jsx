import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/Button.jsx';
import { Card } from '../components/ui/Card.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { login } from '../services/api.js';

export function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const { setSession } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from || '/matches/demo';

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const data = await login({ email, password });
      setSession(data);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-md py-8">
      <Card className="space-y-5">
        <div>
          <h1 className="font-display text-2xl font-bold text-charcoal">
            Welcome back to Krikbuzz Live
          </h1>
          <p className="mt-1 text-xs text-charcoal-muted">
            Sign in to access live over predictions, leaderboard points, and fan chat.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label
              htmlFor="login-email"
              className="mb-1 block text-xs font-semibold text-charcoal"
            >
              Email Address
            </label>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="fan@krikbuzz.com"
              className="w-full rounded-xl border border-sand bg-ivory px-3.5 py-2.5 text-sm text-charcoal placeholder-charcoal-subtle focus:border-forest focus:bg-cream focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="mb-1 block text-xs font-semibold text-charcoal"
            >
              Password
            </label>
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full rounded-xl border border-sand bg-ivory px-3.5 py-2.5 text-sm text-charcoal placeholder-charcoal-subtle focus:border-forest focus:bg-cream focus:outline-none"
            />
          </div>

          {error ? (
            <p
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800"
            >
              {error}
            </p>
          ) : null}

          <Button type="submit" disabled={submitting} className="w-full">
            {submitting ? 'Signing in...' : 'Sign In'}
          </Button>
        </form>

        <p className="text-center text-xs text-charcoal-muted">
          New to Krikbuzz Live?{' '}
          <Link to="/signup" className="font-semibold text-forest hover:underline">
            Create a fan account
          </Link>
        </p>
      </Card>
    </div>
  );
}
