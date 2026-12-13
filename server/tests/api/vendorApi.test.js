import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { TEST_NOW, countEvents, createTestApp, login, vendorRow } from '../helpers.js';

// Seed IDs: 1 A ACTIVE, 2 B KYC_DOCS/NEEDS_RESUB, 3 C CONTRACT_SIGNED, 4 D KYC_VERIFIED,
//           5 E KYC_DOCS, 6 F CONTRACT_SENT, 7 G CONTRACT_SIGNED/WAITING
let app;
let db;
let token;

beforeEach(async () => {
  ({ app, db } = createTestApp());
  token = await login(app, 'huy');
});

const auth = (req) => req.set('Authorization', `Bearer ${token}`);
const latestEvents = (vendorId) => auth(request(app).get(`/api/vendors/${vendorId}/events`));

describe('GET /api/vendors', () => {
  it('returns vendors with computed stuck info, stuck first and Active last', async () => {
    const res = await auth(request(app).get('/api/vendors'));
    expect(res.status).toBe(200);
    expect(res.body.now).toBe(TEST_NOW);
    expect(res.body.stuckThresholdDays).toBe(7);
    expect(res.body.vendors.map((v) => v.name)).toEqual([
      'Company E', 'Company B', 'Company C', 'Company D', 'Company F', 'Company G', 'Company A',
    ]);
    const e = res.body.vendors[0];
    expect(e).toMatchObject({
      daysInStage: 26,
      isStuck: true,
      coordinator: { id: 2, name: 'Huy' },
      allowedStages: ['KYC_VERIFIED'],
      allowedStatuses: ['WAITING_ON_VENDOR', 'NEEDS_RESUBMISSION'],
    });
    const b = res.body.vendors[1];
    expect(b.allowedStages).toEqual([]);
    expect(b.blockedStages[0]).toMatchObject({ stage: 'KYC_VERIFIED', code: 'BLOCKED_BY_STATUS' });
    expect(res.body.vendors.filter((v) => v.isStuck)).toHaveLength(4);
  });
});

describe('POST /api/vendors/:id/stage', () => {
  it('creates exactly one event with the logged-in user and correct from/to', async () => {
    const before = countEvents(db, 3);
    const res = await auth(request(app).post('/api/vendors/3/stage')).send({
      toStage: 'KYC_DOCS_RECEIVED',
      expectedVersion: 2,
    });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      stage: 'KYC_DOCS_RECEIVED',
      status: 'IN_PROGRESS',
      stageEnteredAt: TEST_NOW,
      daysInStage: 0,
      isStuck: false,
      version: 3,
    });
    expect(countEvents(db, 3)).toBe(before + 1);

    const events = (await latestEvents(3)).body.events;
    expect(events[0]).toMatchObject({
      type: 'STAGE_CHANGED',
      from: 'CONTRACT_SIGNED',
      to: 'KYC_DOCS_RECEIVED',
      changedBy: { id: 2, name: 'Huy' },
      changedAt: TEST_NOW,
    });
  });

  it('resets status to IN_PROGRESS and records the reset as a status event', async () => {
    const res = await auth(request(app).post('/api/vendors/7/stage')).send({
      toStage: 'KYC_DOCS_RECEIVED',
      expectedVersion: 3,
    });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('IN_PROGRESS');
    const events = (await latestEvents(7)).body.events.filter((e) => e.changedAt === TEST_NOW);
    expect(events.map((e) => e.type).sort()).toEqual(['STAGE_CHANGED', 'STATUS_CHANGED']);
    expect(events.find((e) => e.type === 'STATUS_CHANGED')).toMatchObject({ from: 'WAITING_ON_VENDOR', to: 'IN_PROGRESS' });
  });

  it('returns 400 BLOCKED_BY_STATUS when verifying KYC that needs resubmission', async () => {
    const res = await auth(request(app).post('/api/vendors/2/stage')).send({ toStage: 'KYC_VERIFIED', expectedVersion: 6 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('BLOCKED_BY_STATUS');
  });

  it('returns 400 NOTE_REQUIRED when moving back without a note', async () => {
    const before = countEvents(db, 4);
    const res = await auth(request(app).post('/api/vendors/4/stage')).send({ toStage: 'KYC_DOCS_RECEIVED', expectedVersion: 4 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('NOTE_REQUIRED');
    expect(countEvents(db, 4)).toBe(before);
  });

  it('returns 400 INVALID_TRANSITION when skipping a stage', async () => {
    const res = await auth(request(app).post('/api/vendors/6/stage')).send({ toStage: 'ACTIVE', expectedVersion: 1 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_TRANSITION');
  });

  it('returns 400 VALIDATION_ERROR for unknown stage or bad version', async () => {
    let res = await auth(request(app).post('/api/vendors/6/stage')).send({ toStage: 'DONE', expectedVersion: 1 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    res = await auth(request(app).post('/api/vendors/6/stage')).send({ toStage: 'CONTRACT_SIGNED', expectedVersion: '1' });
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    res = await auth(request(app).post('/api/vendors/6/stage')).send({ toStage: 'CONTRACT_SIGNED', expectedVersion: 1, note: 'x'.repeat(501) });
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 409 for a stale version and writes no event', async () => {
    const first = await auth(request(app).post('/api/vendors/3/stage')).send({ toStage: 'KYC_DOCS_RECEIVED', expectedVersion: 2 });
    expect(first.status).toBe(200);
    const before = countEvents(db, 3);

    const stale = await auth(request(app).post('/api/vendors/3/status')).send({ toStatus: 'WAITING_ON_VENDOR', expectedVersion: 2 });
    expect(stale.status).toBe(409);
    expect(stale.body.error).toMatchObject({ code: 'VERSION_CONFLICT', details: { currentVersion: 3 } });
    expect(countEvents(db, 3)).toBe(before);
    expect(vendorRow(db, 3).status).toBe('IN_PROGRESS');
  });

  it('a double-submit only creates one event', async () => {
    const body = { toStage: 'CONTRACT_SIGNED', expectedVersion: 1 };
    const [a, b] = await Promise.all([
      auth(request(app).post('/api/vendors/6/stage')).send(body),
      auth(request(app).post('/api/vendors/6/stage')).send(body),
    ]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    expect(countEvents(db, 6)).toBe(2);
  });

  it('returns 404 for an unknown vendor', async () => {
    const res = await auth(request(app).post('/api/vendors/999/stage')).send({ toStage: 'ACTIVE', expectedVersion: 1 });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});

describe('POST /api/vendors/:id/status', () => {
  it('changes status without resetting the stuck clock', async () => {
    const entered = vendorRow(db, 5).stage_entered_at;
    const res = await auth(request(app).post('/api/vendors/5/status')).send({
      toStatus: 'NEEDS_RESUBMISSION',
      expectedVersion: 3,
      note: 'Thiếu CCCD của người đại diện',
    });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'NEEDS_RESUBMISSION', stageEnteredAt: entered, daysInStage: 26, isStuck: true, version: 4 });
    expect(vendorRow(db, 5).stage_entered_at).toBe(entered);

    const [event] = (await latestEvents(5)).body.events;
    expect(event).toMatchObject({
      type: 'STATUS_CHANGED',
      from: 'IN_PROGRESS',
      to: 'NEEDS_RESUBMISSION',
      changedBy: { id: 2 },
      note: 'Thiếu CCCD của người đại diện',
    });
  });

  it('returns 400 NOTE_REQUIRED for NEEDS_RESUBMISSION without note', async () => {
    const res = await auth(request(app).post('/api/vendors/5/status')).send({ toStatus: 'NEEDS_RESUBMISSION', expectedVersion: 3 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('NOTE_REQUIRED');
  });

  it('returns 400 INVALID_STATUS for Active vendors', async () => {
    const res = await auth(request(app).post('/api/vendors/1/status')).send({ toStatus: 'WAITING_ON_VENDOR', expectedVersion: 5 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_STATUS');
  });
});

describe('GET /api/vendors/:id/events', () => {
  it('returns history newest first', async () => {
    const res = await latestEvents(2);
    expect(res.status).toBe(200);
    expect(res.body.vendorId).toBe(2);
    const times = res.body.events.map((e) => e.changedAt);
    expect(times).toEqual([...times].sort().reverse());
    expect(res.body.events[0]).toMatchObject({ to: 'NEEDS_RESUBMISSION', changedBy: { name: 'Huy' } });
    expect(res.body.events.at(-1)).toMatchObject({ from: null, to: 'CONTRACT_SENT' });
  });

  it('returns 404 for an unknown vendor', async () => {
    const res = await latestEvents(999);
    expect(res.status).toBe(404);
  });

  it('history is append-only at the database level', () => {
    expect(() => db.prepare('DELETE FROM vendor_events').run()).toThrow(/append-only/);
    expect(() => db.prepare("UPDATE vendor_events SET note = 'x'").run()).toThrow(/append-only/);
  });
});
