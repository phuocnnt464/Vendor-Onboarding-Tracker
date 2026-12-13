import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';
import { clock } from './clock.js';
import { openDb } from './db/connection.js';
import { seedDatabase } from './db/seed.js';
import { createApp } from './app.js';

const db = openDb(config.dbPath);

const { count } = db.prepare('SELECT COUNT(*) AS count FROM users').get();
if (count === 0) {
  console.log('Database is empty, seeding sample data (run `npm run seed` to reset anytime)...');
  seedDatabase(db);
}

const app = createApp({ db, clock, config, serveClient: true });

app.listen(config.port, () => {
  console.log(`API listening on http://localhost:${config.port}`);
  console.log(`Database: ${path.relative(config.rootDir, config.dbPath)}`);
  console.log(config.appNow ? `Clock fixed at APP_NOW=${config.appNow}` : 'Clock: system time');
  if (fs.existsSync(path.join(config.clientDist, 'index.html'))) {
    console.log(`Serving built client from client/dist at http://localhost:${config.port}`);
  }
});
