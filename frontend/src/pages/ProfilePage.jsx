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
    <div className="mx-auto max-w-xl space-y-6">
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <h1 className="text-xl font-bold text-white">User Profile</h1>
            <p className="text-xs text-slate-400">
              Account identity and server-verified authorization role
            </p>
          </div>
          <Badge variant={isAdmin ? 'warning' : 'success'}>{user?.role}</Badge>
        </div>

        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
            <dt className="text-xs text-slate-400">Name</dt>
            <dd className="mt-0.5 font-semibold text-white">{user?.name}</dd>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
            <dt className="text-xs text-slate-400">Email</dt>
            <dd className="mt-0.5 font-semibold text-white">{user?.email}</dd>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
            <dt className="text-xs text-slate-400">Role</dt>
            <dd className="mt-0.5 font-semibold capitalize text-white">{user?.role}</dd>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
            <dt className="text-xs text-slate-400">User ID</dt>
            <dd className="mt-0.5 truncate font-mono text-xs text-slate-300">{user?.id}</dd>
          </div>
        </dl>

        <div className="flex flex-wrap gap-3 pt-2">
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
