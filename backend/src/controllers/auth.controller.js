import { loginUser, signupUser } from '../services/auth.service.js';

/**
 * Creates auth route controllers bound to repository and JWT configuration.
 */
export function createAuthController({ userRepo, jwtSecret, jwtExpiresIn }) {
  return {
    async signup(req, res, next) {
      try {
        const result = await signupUser(req.body, {
          userRepo,
          jwtSecret,
          jwtExpiresIn,
        });
        return res.status(201).json(result);
      } catch (err) {
        return next(err);
      }
    },

    async login(req, res, next) {
      try {
        const result = await loginUser(req.body, {
          userRepo,
          jwtSecret,
          jwtExpiresIn,
        });
        return res.status(200).json(result);
      } catch (err) {
        return next(err);
      }
    },
  };
}
