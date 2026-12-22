import jwt from 'jsonwebtoken';
import { AppError } from '../utils/appError.js';

/**
 * Verifies the Bearer JWT from the Authorization header and attaches `req.user`.
 * Derives identity and role exclusively from the signed token.
 */
export function authenticate({ jwtSecret }) {
  return (req, _res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(new AppError('Authentication required', 401));
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return next(new AppError('Authentication required', 401));
    }

    try {
      const payload = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] });
      if (!payload?.sub || (payload?.role !== 'fan' && payload?.role !== 'admin')) {
        return next(new AppError('Invalid authentication token', 401));
      }

      req.user = {
        id: payload.sub,
        role: payload.role,
      };
      return next();
    } catch (err) {
      if (err?.name === 'TokenExpiredError') {
        return next(new AppError('Authentication token has expired', 401));
      }
      return next(new AppError('Invalid authentication token', 401));
    }
  };
}

/**
 * Restricts access to users holding one of the allowed server-verified roles.
 */
export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required', 401));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError('Forbidden: insufficient permissions', 403));
    }
    return next();
  };
}
