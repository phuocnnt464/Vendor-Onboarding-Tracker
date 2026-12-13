import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';

const schemaPath = path.join(path.dirname(fileURLToPath(import.meta.url)), 'schema.sql');
const schemaSql = fs.readFileSync(schemaPath, 'utf8');

/** Mở (hoặc tạo) database SQLite và đảm bảo schema tồn tại. */
export function openDb(file) {
  if (file !== ':memory:') {
    fs.mkdirSync(path.dirname(file), { recursive: true });
  }
  const db = new Database(file);
  if (file !== ':memory:') db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(schemaSql);
  return db;
}

/** Xoá toàn bộ bảng rồi tạo lại từ schema.sql. */
export function resetSchema(db) {
  db.exec(`
    DROP TRIGGER IF EXISTS vendor_events_no_update;
    DROP TRIGGER IF EXISTS vendor_events_no_delete;
    DROP TABLE IF EXISTS vendor_events;
    DROP TABLE IF EXISTS vendors;
    DROP TABLE IF EXISTS users;
  `);
  db.exec(schemaSql);
}
