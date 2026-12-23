import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';

function navLinkClass({ isActive }) {
  return `rounded-lg px-3 py-1.5 text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-400 ${
    isActive
      ? 'bg-emerald-500/15 text-emerald-300'
      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
  }`;
}

export function Header({ apiStatus }) {
  const { isAuthenticated, isAdmin, user, logout } = useAuth();
  const navigate = useNavigate();

  const statusBadge =
    apiStatus === 'ok'
      ? { variant: 'success', text: 'API Online' }
      : apiStatus === 'error'
        ? { variant: 'danger', text: 'API Offline' }
        : { variant: 'warning', text: 'Checking API' };

  function handleLogout() {
    logout();
    navigate('/');
  }

  return (
    <header className="sticky top-0 z-20 border-b border-slate-800 bg-slate-950/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link
          to="/"
          className="flex items-center gap-3 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-400"
          aria-label="Krikbuzz Live Home"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500 font-bold text-slate-950">
            KL
          </div>
          <div>
            <span className="block text-lg font-bold tracking-tight text-white">
              Krikbuzz Live
            </span>
            <span className="block text-xs text-slate-400">Real-Time Cricket Match Centre</span>
          </div>
        </Link>

        <nav aria-label="Primary Navigation" className="flex flex-wrap items-center gap-1.5">
          <NavLink to="/" end className={navLinkClass}>
            Dashboard
          </NavLink>
          <NavLink to="/matches/demo" className={navLinkClass}>
            Match Centre
          </NavLink>
          {isAuthenticated ? (
            <>
              <NavLink to="/profile" className={navLinkClass}>
                Profile ({user?.name})
              </NavLink>
              {isAdmin ? (
                <NavLink to="/admin" className={navLinkClass}>
                  Admin
                </NavLink>
              ) : null}
            </>
          ) : (
            <>
              <NavLink to="/login" className={navLinkClass}>
                Sign In
              </NavLink>
              <NavLink to="/signup" className={navLinkClass}>
                Sign Up
              </NavLink>
            </>
          )}
        </nav>

        <div className="flex items-center gap-2.5">
          <Badge variant={statusBadge.variant} aria-live="polite">
            <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
            {statusBadge.text}
          </Badge>
          {isAuthenticated ? (
            <Button variant="secondary" onClick={handleLogout} aria-label="Sign out">
              Sign Out
            </Button>
          ) : null}
        </div>
      </div>
    </header>
  );
}
