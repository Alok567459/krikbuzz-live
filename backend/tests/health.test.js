import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

const app = createApp({
  frontendUrl: 'http://localhost:5173',
  jwtSecret: 'test-jwt-secret-key-at-least-16-chars',
  nodeEnv: 'test',
});

describe('GET /api/health', () => {
  it('returns 200 and exact { status: "ok" } payload', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('returns 404 for unknown routes', async () => {
    const res = await request(app).get('/api/unknown-route');

    expect(res.status).toBe(404);
    expect(res.body).toHaveProperty('error', 'Not Found');
  });
});
