import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

const TEST_JWT_SECRET = 'test-secret-for-auth-suite-minimum-32-chars!!';

function createInMemoryUserRepo() {
  const users = new Map();
  let counter = 1;

  return {
    async findUnique({ where }) {
      if (where.email) {
        return [...users.values()].find((u) => u.email === where.email) ?? null;
      }
      if (where.id) {
        return users.get(where.id) ?? null;
      }
      return null;
    },
    async create({ data }) {
      const existing = [...users.values()].find((u) => u.email === data.email);
      if (existing) {
        const err = new Error('Unique constraint failed');
        err.code = 'P2002';
        throw err;
      }
      const now = new Date().toISOString();
      const user = {
        id: `user-${counter++}`,
        name: data.name,
        email: data.email,
        passwordHash: data.passwordHash,
        role: data.role ?? 'fan',
        createdAt: now,
        updatedAt: now,
      };
      users.set(user.id, user);
      return user;
    },
    seed(user) {
      users.set(user.id, user);
    },
  };
}

describe('Authentication & RBAC', () => {
  let app;
  let userRepo;

  beforeEach(() => {
    userRepo = createInMemoryUserRepo();
    app = createApp({
      frontendUrl: 'http://localhost:5173',
      jwtSecret: TEST_JWT_SECRET,
      jwtExpiresIn: '1h',
      nodeEnv: 'test',
      userRepo,
      authRateLimitMax: 100,
    });
  });

  it('signs up a new user with default fan role and hides passwordHash', async () => {
    const res = await request(app).post('/api/auth/signup').send({
      name: 'Virat Fan',
      email: '  Fan@Example.COM  ',
      password: 'StrongPassword@123',
      role: 'admin', // Must be ignored
    });

    expect(res.status).toBe(201);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.user).toMatchObject({
      name: 'Virat Fan',
      email: 'fan@example.com',
      role: 'fan',
    });
    expect(res.body.user).not.toHaveProperty('passwordHash');

    const decoded = jwt.verify(res.body.token, TEST_JWT_SECRET);
    expect(decoded.role).toBe('fan');
    expect(decoded.sub).toBe(res.body.user.id);
  });

  it('rejects duplicate email signup with 409', async () => {
    await request(app).post('/api/auth/signup').send({
      name: 'First User',
      email: 'dup@example.com',
      password: 'StrongPassword@123',
    });

    const res = await request(app).post('/api/auth/signup').send({
      name: 'Second User',
      email: 'DUP@example.com',
      password: 'StrongPassword@123',
    });

    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/already registered/i);
  });

  it('rejects invalid email on signup with 400', async () => {
    const res = await request(app).post('/api/auth/signup').send({
      name: 'Bad Email',
      email: 'not-an-email',
      password: 'StrongPassword@123',
    });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Validation Error');
  });

  it('rejects weak password on signup with 400', async () => {
    const res = await request(app).post('/api/auth/signup').send({
      name: 'Weak Pass',
      email: 'weak@example.com',
      password: 'password',
    });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Validation Error');
  });

  it('logs in successfully with valid credentials and normalized email', async () => {
    await request(app).post('/api/auth/signup').send({
      name: 'Login User',
      email: 'player@example.com',
      password: 'StrongPassword@123',
    });

    const res = await request(app).post('/api/auth/login').send({
      email: '  PLAYER@EXAMPLE.COM ',
      password: 'StrongPassword@123',
    });

    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.user.email).toBe('player@example.com');
    expect(res.body.user.role).toBe('fan');
    expect(res.body.user).not.toHaveProperty('passwordHash');
  });

  it('returns generic 401 for incorrect password and unknown email', async () => {
    await request(app).post('/api/auth/signup').send({
      name: 'Real User',
      email: 'real@example.com',
      password: 'StrongPassword@123',
    });

    const wrongPassRes = await request(app).post('/api/auth/login').send({
      email: 'real@example.com',
      password: 'WrongPassword@999',
    });

    const unknownEmailRes = await request(app).post('/api/auth/login').send({
      email: 'missing@example.com',
      password: 'WrongPassword@999',
    });

    expect(wrongPassRes.status).toBe(401);
    expect(unknownEmailRes.status).toBe(401);
    expect(wrongPassRes.body.error).toBe('Invalid email or password');
    expect(unknownEmailRes.body.error).toBe('Invalid email or password');
  });

  it('rejects missing JWT on protected admin endpoint with 401', async () => {
    const res = await request(app).get('/api/admin/status');

    expect(res.status).toBe(401);
  });

  it('rejects invalid JWT on protected admin endpoint with 401', async () => {
    const res = await request(app)
      .get('/api/admin/status')
      .set('Authorization', 'Bearer invalid.jwt.token');

    expect(res.status).toBe(401);
  });

  it('rejects expired JWT on protected admin endpoint with 401', async () => {
    const expiredToken = jwt.sign(
      { sub: 'admin-1', role: 'admin' },
      TEST_JWT_SECRET,
      { algorithm: 'HS256', expiresIn: '-10s' }
    );

    const res = await request(app)
      .get('/api/admin/status')
      .set('Authorization', `Bearer ${expiredToken}`);

    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/expired/i);
  });

  it('forbids fan role from accessing admin endpoint with 403', async () => {
    const signupRes = await request(app).post('/api/auth/signup').send({
      name: 'Regular Fan',
      email: 'regularfan@example.com',
      password: 'StrongPassword@123',
    });

    const res = await request(app)
      .get('/api/admin/status')
      .set('Authorization', `Bearer ${signupRes.body.token}`)
      .set('x-user-role', 'admin'); // Must be ignored

    expect(res.status).toBe(403);
  });

  it('allows admin role to access admin endpoint with 200', async () => {
    const adminToken = jwt.sign(
      { sub: 'admin-1', role: 'admin' },
      TEST_JWT_SECRET,
      { algorithm: 'HS256', expiresIn: '1h' }
    );

    const res = await request(app)
      .get('/api/admin/status')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', role: 'admin' });
  });
});
