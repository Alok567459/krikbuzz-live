import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/Button.jsx';
import { Card } from '../components/ui/Card.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { signup } from '../services/api.js';

export function SignupPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const { setSession } = useAuth();
  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const data = await signup({ name, email, password });
      setSession(data);
      navigate('/matches/demo', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign up failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-md py-8">
      <Card className="space-y-5">
        <div>
          <h1 className="font-display text-2xl font-bold text-charcoal">Create Fan Account</h1>
          <p className="mt-1 text-xs text-charcoal-muted">
            Join live match discussions and over-by-over predictions.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label
              htmlFor="signup-name"
              className="mb-1 block text-xs font-semibold text-charcoal"
            >
              Display Name
            </label>
            <input
              id="signup-name"
              type="text"
              required
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              className="w-full rounded-xl border border-sand bg-ivory px-3.5 py-2.5 text-sm text-charcoal placeholder-charcoal-subtle focus:border-forest focus:bg-cream focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="signup-email"
              className="mb-1 block text-xs font-semibold text-charcoal"
            >
              Email Address
            </label>
            <input
              id="signup-email"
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
              htmlFor="signup-password"
              className="mb-1 block text-xs font-semibold text-charcoal"
            >
              Password
            </label>
            <input
              id="signup-password"
              type="password"
              required
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 chars + 1 number"
              className="w-full rounded-xl border border-sand bg-ivory px-3.5 py-2.5 text-sm text-charcoal placeholder-charcoal-subtle focus:border-forest focus:bg-cream focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-charcoal-subtle">
              Minimum 8 characters with at least one number (e.g. <code>fan12345</code>).
            </p>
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
            {submitting ? 'Creating account...' : 'Create Account'}
          </Button>
        </form>

        <p className="text-center text-xs text-charcoal-muted">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-forest hover:underline">
            Sign in
          </Link>
        </p>
      </Card>
    </div>
  );
}
