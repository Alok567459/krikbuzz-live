import { Navigate, useLocation } from 'react-router-dom';
import { Card } from '../ui/Card.jsx';
import { useAuth } from '../../context/AuthContext.jsx';

export function ProtectedRoute({ children, requiredRole = null }) {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (requiredRole && user?.role !== requiredRole) {
    return (
      <Card className="border-rose-200 bg-rose-50 py-8 text-center">
        <h2 className="font-display text-lg font-semibold text-rose-900">Access Denied</h2>
        <p className="mt-1 text-sm text-rose-700">
          This route requires <strong>{requiredRole}</strong> privileges verified by the backend.
        </p>
      </Card>
    );
  }

  return children;
}
