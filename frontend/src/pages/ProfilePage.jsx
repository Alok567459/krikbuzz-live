import { Link, useNavigate } from 'react-router-dom';
import { Badge } from '../components/ui/Badge.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Card } from '../components/ui/Card.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export function ProfilePage() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/');
  }

  return (
    <div className="mx-auto max-w-xl space-y-6 py-4">
      <Card className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sand pb-3">
          <div>
            <h1 className="font-display text-2xl font-bold text-charcoal">User Profile</h1>
            <p className="text-xs text-charcoal-muted">
              Account identity and server-verified authorization role
            </p>
          </div>
          <Badge variant={isAdmin ? 'warning' : 'success'}>{user?.role}</Badge>
        </div>

        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div className="rounded-xl border border-sand bg-ivory p-3.5">
            <dt className="text-xs text-charcoal-subtle">Name</dt>
            <dd className="mt-0.5 font-semibold text-charcoal">{user?.name}</dd>
          </div>
          <div className="rounded-xl border border-sand bg-ivory p-3.5">
            <dt className="text-xs text-charcoal-subtle">Email</dt>
            <dd className="mt-0.5 font-semibold text-charcoal">{user?.email}</dd>
          </div>
          <div className="rounded-xl border border-sand bg-ivory p-3.5">
            <dt className="text-xs text-charcoal-subtle">Role</dt>
            <dd className="mt-0.5 font-semibold capitalize text-charcoal">{user?.role}</dd>
          </div>
          <div className="rounded-xl border border-sand bg-ivory p-3.5">
            <dt className="text-xs text-charcoal-subtle">User ID</dt>
            <dd className="mt-0.5 truncate font-mono text-xs text-charcoal-muted">{user?.id}</dd>
          </div>
        </dl>

        <div className="flex flex-wrap gap-3 pt-1">
          <Link to="/matches/demo">
            <Button>Go to Match Centre</Button>
          </Link>
          {isAdmin ? (
            <Link to="/admin">
              <Button variant="secondary">Open Admin Controls</Button>
            </Link>
          ) : null}
          <Button variant="secondary" onClick={handleLogout}>
            Sign Out
          </Button>
        </div>
      </Card>
    </div>
  );
}
