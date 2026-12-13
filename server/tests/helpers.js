import request from 'supertest';
import { createApp } from '../app.js';
import { createClock } from '../clock.js';
import { openDb } from '../db/connection.js';
import { seedDatabase } from '../db/seed.js';

export const TEST_NOW = '2026-08-10T09:00:00.000Z';

const testConfig = {
  stuckThresholdDays: 7,
  noteMaxLength: 500,
  clientDist: 'does-not-exist',
};

/** App mới với SQLite :memory: và dữ liệu seed cho mỗi test. */
export function createTestApp({ now = TEST_NOW } = {}) {
  const db = openDb(':memory:');
  seedDatabase(db);
  const app = createApp({ db, clock: createClock(now), config: testConfig });
  return { app, db };
}

export async function login(app, username = 'linh', password = `${username}123`) {
  const res = await request(app).post('/api/login').send({ username, password });
  if (res.status !== 200) throw new Error(`Login failed for ${username}: ${res.status}`);
  return res.body.token;
}

export function countEvents(db, vendorId) {
  return db.prepare('SELECT COUNT(*) AS n FROM vendor_events WHERE vendor_id = ?').get(vendorId).n;
}

export function vendorRow(db, vendorId) {
  return db.prepare('SELECT * FROM vendors WHERE id = ?').get(vendorId);
}
