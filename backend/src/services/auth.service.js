import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { AppError } from '../utils/appError.js';

const BCRYPT_SALT_ROUNDS = 12;
// Pre-computed dummy hash used when a login email does not exist,
// reducing timing differences between unknown-user and wrong-password attempts.
const DUMMY_PASSWORD_HASH =
  '$2a$12$R9h/cIPz0gi.URNNX3kh2OPST9/PgBkqquzi.Ss7KIUgO2t0jWMUW';

/**
 * Normalizes an email address for consistent lookup and uniqueness.
 * @param {string} email
 */
export function normalizeEmail(email) {
  return email.trim().toLowerCase();
}

/**
 * Returns a safe user DTO with passwordHash explicitly excluded.
 * @param {object} user
 */
export function sanitizeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

/**
 * Signs a JWT token containing only user id (sub) and server-assigned role.
 */
export function signToken(user, { jwtSecret, jwtExpiresIn = '24h' }) {
  return jwt.sign({ sub: user.id, role: user.role }, jwtSecret, {
    algorithm: 'HS256',
    expiresIn: jwtExpiresIn,
  });
}

/**
 * Registers a new user with the default `fan` role.
 * Never allows clients to assign `admin` or any arbitrary role.
 */
export async function signupUser(
  { name, email, password },
  { userRepo, jwtSecret, jwtExpiresIn }
) {
  const normalizedEmail = normalizeEmail(email);
  const existing = await userRepo.findUnique({ where: { email: normalizedEmail } });

  if (existing) {
    throw new AppError('Email is already registered', 409);
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

  let user;
  try {
    user = await userRepo.create({
      data: {
        name: name.trim(),
        email: normalizedEmail,
        passwordHash,
        role: 'fan', // Always enforced server-side
      },
    });
  } catch (err) {
    if (err?.code === 'P2002') {
      throw new AppError('Email is already registered', 409);
    }
    throw err;
  }

  const token = signToken(user, { jwtSecret, jwtExpiresIn });
  return { token, user: sanitizeUser(user) };
}

/**
 * Authenticates a user by email and password.
 * Returns a generic 401 error for both unknown emails and wrong passwords.
 */
export async function loginUser(
  { email, password },
  { userRepo, jwtSecret, jwtExpiresIn }
) {
  const normalizedEmail = normalizeEmail(email);
  const user = await userRepo.findUnique({ where: { email: normalizedEmail } });

  if (!user) {
    await bcrypt.compare(password, DUMMY_PASSWORD_HASH);
    throw new AppError('Invalid email or password', 401);
  }

  const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
  if (!isPasswordValid) {
    throw new AppError('Invalid email or password', 401);
  }

  const token = signToken(user, { jwtSecret, jwtExpiresIn });
  return { token, user: sanitizeUser(user) };
}
