import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';

function navLinkClass({ isActive }) {
  return `rounded-xl px-3 py-1.5 text-sm font-medium transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-forest/30 ${
    isActive
      ? 'bg-forest text-cream shadow-sm'
      : 'text-charcoal-muted hover:bg-beige hover:text-charcoal'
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
    <header className="sticky top-0 z-20 border-b border-sand bg-cream/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
        <Link
          to="/"
          className="flex items-center gap-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-forest/30"
          aria-label="Krikbuzz Live Home"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-forest font-display text-base font-bold text-cream shadow-sm">
            KL
          </div>
          <div>
            <span className="block font-display text-lg font-bold tracking-tight text-charcoal">
              Krikbuzz Live
            </span>
            <span className="block text-xs text-charcoal-subtle">
              Cricket Match Centre &amp; AI
            </span>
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
            <span
              className={`h-1.5 w-1.5 rounded-full bg-current ${
                apiStatus === 'ok' ? 'live-dot' : ''
              }`}
              aria-hidden="true"
            />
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
