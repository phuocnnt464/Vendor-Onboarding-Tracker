import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, login } from '../helpers.js';

let app;

beforeEach(() => {
  ({ app } = createTestApp());
});

describe('authentication', () => {
  it('returns 401 UNAUTHENTICATED without a token', async () => {
    const res = await request(app).get('/api/vendors');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('returns 401 with an unknown token', async () => {
    const res = await request(app).get('/api/vendors').set('Authorization', 'Bearer not-a-real-token');
    expect(res.status).toBe(401);
  });

  it('protects write endpoints', async () => {
    const res = await request(app).post('/api/vendors/3/stage').send({ toStage: 'KYC_DOCS_RECEIVED', expectedVersion: 2 });
    expect(res.status).toBe(401);
  });

  it('logs in with valid credentials', async () => {
    const res = await request(app).post('/api/login').send({ username: 'linh', password: 'linh123' });
    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toEqual({ id: 1, username: 'linh', name: 'Linh' });
  });

  it('rejects wrong password with 401 INVALID_CREDENTIALS', async () => {
    const res = await request(app).post('/api/login').send({ username: 'linh', password: 'nope' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('rejects missing fields with 400 VALIDATION_ERROR', async () => {
    const res = await request(app).post('/api/login').send({ username: 'linh' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('GET /api/me returns the current user', async () => {
    const token = await login(app, 'mai');
    const res = await request(app).get('/api/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ id: 3, username: 'mai', name: 'Mai' });
  });

  it('logout invalidates the token', async () => {
    const token = await login(app, 'linh');
    const out = await request(app).post('/api/logout').set('Authorization', `Bearer ${token}`);
    expect(out.status).toBe(204);
    const res = await request(app).get('/api/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(401);
  });

  it('ignores changedBy in the request body and records the token user', async () => {
    const token = await login(app, 'linh');
    const res = await request(app)
      .post('/api/vendors/3/stage')
      .set('Authorization', `Bearer ${token}`)
      .send({ toStage: 'KYC_DOCS_RECEIVED', expectedVersion: 2, changedBy: 3, changed_by: 3 });
    expect(res.status).toBe(200);

    const events = await request(app).get('/api/vendors/3/events').set('Authorization', `Bearer ${token}`);
    expect(events.body.events[0].changedBy).toEqual({ id: 1, name: 'Linh' });
  });

  it('returns JSON 404 for unknown API routes', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
