import Database from 'better-sqlite3';
import path from 'path';

// Singleton guard — Next dev hot-reload re-imports modules; keep one DB handle.
const globalForDb = globalThis as unknown as { __db?: Database.Database };

const SEED_OFFICES = [
  'Head Office',
  'Dhaka North Branch',
  'Dhaka South Branch',
  'Dhaka West Branch',
  'Dhaka East Branch',
  'Chittagong Main Office',
  'Chittagong Port Office',
  'Sylhet Office',
  'Rajshahi Office',
  'Khulna Office',
  'Barisal Office',
  'Rangpur Office',
  'Mymensingh Office',
  'Comilla Office',
  'Narayanganj Office',
  'Gazipur Office',
  'Bogura Office',
  'Jessore Office',
  "Cox's Bazar Office",
  'Tangail Office',
];

function init(): Database.Database {
  const dbPath = path.join(process.cwd(), 'geo-boundary-poc.db');
  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('busy_timeout = 5000');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS offices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS boundaries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      office_id INTEGER NOT NULL UNIQUE REFERENCES offices(id),
      geojson TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  const count = db.prepare('SELECT COUNT(*) AS c FROM offices').get() as { c: number };
  if (count.c === 0) {
    const insert = db.prepare('INSERT INTO offices (name) VALUES (?)');
    const seed = db.transaction((names: string[]) => {
      for (const name of names) insert.run(name);
    });
    seed(SEED_OFFICES);
  }

  return db;
}

// Lazy singleton — opening the DB at module-import time runs during Next's
// build-time page-data collection, where parallel workers collide on the WAL
// file. Defer until first request instead.
export function getDb(): Database.Database {
  if (!globalForDb.__db) globalForDb.__db = init();
  return globalForDb.__db;
}
