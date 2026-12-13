// Tạo dữ liệu mẫu khớp spreadsheet ví dụ (APP_NOW = 2026-08-10).
// Chạy: npm run seed  → xoá và tạo lại database.

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb, resetSchema } from './connection.js';

export const SEED_USERS = [
  { id: 1, username: 'linh', name: 'Linh', password: 'linh123' },
  { id: 2, username: 'huy', name: 'Huy', password: 'huy123' },
  { id: 3, username: 'mai', name: 'Mai', password: 'mai123' },
];

const U = { linh: 1, huy: 2, mai: 3 };

// Mỗi vendor có lịch sử đầy đủ từ lúc tạo đến trạng thái hiện tại.
// [changedAt, type, from, to, by, note]
const SEED_VENDORS = [
  {
    id: 1, name: 'Company A', region: 'HCMC', coordinator: 'linh',
    history: [
      ['2026-06-01T02:00:00.000Z', 'STAGE_CHANGED', null, 'CONTRACT_SENT', 'linh', 'Vendor created'],
      ['2026-06-05T03:15:00.000Z', 'STAGE_CHANGED', 'CONTRACT_SENT', 'CONTRACT_SIGNED', 'linh', null],
      ['2026-06-12T08:30:00.000Z', 'STAGE_CHANGED', 'CONTRACT_SIGNED', 'KYC_DOCS_RECEIVED', 'linh', null],
      ['2026-06-20T04:00:00.000Z', 'STAGE_CHANGED', 'KYC_DOCS_RECEIVED', 'KYC_VERIFIED', 'mai', 'Compliance duyệt đạt'],
      ['2026-07-02T03:00:00.000Z', 'STAGE_CHANGED', 'KYC_VERIFIED', 'ACTIVE', 'linh', 'Đã kích hoạt tài khoản'],
    ],
  },
  {
    id: 2, name: 'Company B', region: 'Can Tho', coordinator: 'huy',
    history: [
      ['2026-06-25T02:00:00.000Z', 'STAGE_CHANGED', null, 'CONTRACT_SENT', 'huy', 'Vendor created'],
      ['2026-07-03T07:20:00.000Z', 'STAGE_CHANGED', 'CONTRACT_SENT', 'CONTRACT_SIGNED', 'huy', null],
      ['2026-07-18T02:40:00.000Z', 'STAGE_CHANGED', 'CONTRACT_SIGNED', 'KYC_DOCS_RECEIVED', 'huy', null],
      ['2026-07-22T04:05:00.000Z', 'STATUS_CHANGED', 'IN_PROGRESS', 'NEEDS_RESUBMISSION', 'huy', 'Thiếu CCCD của người đại diện'],
      ['2026-07-25T02:30:00.000Z', 'STATUS_CHANGED', 'NEEDS_RESUBMISSION', 'IN_PROGRESS', 'mai', 'Vendor đã gửi lại'],
      ['2026-07-30T07:12:00.000Z', 'STATUS_CHANGED', 'IN_PROGRESS', 'NEEDS_RESUBMISSION', 'huy', 'Giấy phép kinh doanh bị mờ, yêu cầu gửi lại'],
    ],
  },
  {
    id: 3, name: 'Company C', region: 'Hanoi', coordinator: 'linh',
    history: [
      ['2026-07-20T03:00:00.000Z', 'STAGE_CHANGED', null, 'CONTRACT_SENT', 'linh', 'Vendor created'],
      ['2026-07-28T04:00:00.000Z', 'STAGE_CHANGED', 'CONTRACT_SENT', 'CONTRACT_SIGNED', 'linh', null],
    ],
  },
  {
    id: 4, name: 'Company D', region: 'HCMC', coordinator: 'mai',
    history: [
      ['2026-07-01T02:00:00.000Z', 'STAGE_CHANGED', null, 'CONTRACT_SENT', 'mai', 'Vendor created'],
      ['2026-07-08T06:45:00.000Z', 'STAGE_CHANGED', 'CONTRACT_SENT', 'CONTRACT_SIGNED', 'mai', null],
      ['2026-07-20T03:10:00.000Z', 'STAGE_CHANGED', 'CONTRACT_SIGNED', 'KYC_DOCS_RECEIVED', 'mai', null],
      ['2026-08-01T03:00:00.000Z', 'STAGE_CHANGED', 'KYC_DOCS_RECEIVED', 'KYC_VERIFIED', 'mai', 'Compliance duyệt qua Slack'],
    ],
  },
  {
    id: 5, name: 'Company E', region: 'Da Nang', coordinator: 'huy',
    history: [
      ['2026-06-28T02:00:00.000Z', 'STAGE_CHANGED', null, 'CONTRACT_SENT', 'huy', 'Vendor created'],
      ['2026-07-06T09:00:00.000Z', 'STAGE_CHANGED', 'CONTRACT_SENT', 'CONTRACT_SIGNED', 'huy', null],
      ['2026-07-15T03:00:00.000Z', 'STAGE_CHANGED', 'CONTRACT_SIGNED', 'KYC_DOCS_RECEIVED', 'huy', null],
    ],
  },
  {
    id: 6, name: 'Company F', region: 'HCMC', coordinator: 'mai',
    history: [
      ['2026-08-05T02:00:00.000Z', 'STAGE_CHANGED', null, 'CONTRACT_SENT', 'mai', 'Vendor created'],
    ],
  },
  {
    id: 7, name: 'Company G', region: 'Hai Phong', coordinator: 'huy',
    history: [
      ['2026-07-30T02:00:00.000Z', 'STAGE_CHANGED', null, 'CONTRACT_SENT', 'huy', 'Vendor created'],
      ['2026-08-06T03:00:00.000Z', 'STAGE_CHANGED', 'CONTRACT_SENT', 'CONTRACT_SIGNED', 'huy', null],
      ['2026-08-07T08:20:00.000Z', 'STATUS_CHANGED', 'IN_PROGRESS', 'WAITING_ON_VENDOR', 'huy', 'Chờ vendor gửi giấy tờ KYC'],
    ],
  },
];

/** Suy ra trạng thái hiện tại (stage, status, stage_entered_at, version) từ lịch sử. */
function replay(history) {
  let stage = null;
  let status = 'IN_PROGRESS';
  let stageEnteredAt = null;
  for (const [at, type, , to] of history) {
    if (type === 'STAGE_CHANGED') {
      stage = to;
      status = 'IN_PROGRESS';
      stageEnteredAt = at;
    } else {
      status = to;
    }
  }
  return { stage, status, stageEnteredAt, version: history.length };
}

/** Xoá toàn bộ dữ liệu và nạp dữ liệu mẫu. */
export function seedDatabase(db) {
  resetSchema(db);
  const insertUser = db.prepare('INSERT INTO users (id, username, name, password) VALUES (@id, @username, @name, @password)');
  const insertVendor = db.prepare(`
    INSERT INTO vendors (id, name, region, coordinator_id, stage, status, stage_entered_at, version)
    VALUES (@id, @name, @region, @coordinatorId, @stage, @status, @stageEnteredAt, @version)
  `);
  const insertEvent = db.prepare(`
    INSERT INTO vendor_events (vendor_id, event_type, from_value, to_value, changed_by, changed_at, note)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  db.transaction(() => {
    SEED_USERS.forEach((u) => insertUser.run(u));
    for (const v of SEED_VENDORS) {
      insertVendor.run({
        id: v.id,
        name: v.name,
        region: v.region,
        coordinatorId: U[v.coordinator],
        ...replay(v.history),
      });
      for (const [at, type, from, to, by, note] of v.history) {
        insertEvent.run(v.id, type, from, to, U[by], at, note);
      }
    }
  })();

  return { users: SEED_USERS.length, vendors: SEED_VENDORS.length };
}

// Chạy trực tiếp: node server/db/seed.js
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const { config } = await import('../config.js');
  const db = openDb(config.dbPath);
  const result = seedDatabase(db);
  db.close();
  console.log(`Seeded ${result.users} users and ${result.vendors} vendors into ${path.relative(config.rootDir, config.dbPath)}`);
}
