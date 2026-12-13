import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const serverDir = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(serverDir, '..');

// .env nằm trong server/, nạp theo đường dẫn tuyệt đối nên chạy từ thư mục nào cũng được.
dotenv.config({ path: path.join(serverDir, '.env') });

function resolveDbPath(p) {
  if (!p) return path.join(serverDir, 'data', 'app.db');
  if (p === ':memory:' || path.isAbsolute(p)) return p;
  return path.join(serverDir, p);
}

export const config = {
  rootDir,
  serverDir,
  port: Number(process.env.PORT) || 3001,
  stuckThresholdDays: Number(process.env.STUCK_THRESHOLD_DAYS) || 7,
  appNow: process.env.APP_NOW?.trim() || null,
  dbPath: resolveDbPath(process.env.DB_PATH),
  clientDist: path.join(rootDir, 'client', 'dist'),
  noteMaxLength: 500,
};
