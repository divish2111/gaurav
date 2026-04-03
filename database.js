const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, 'constructhub.db');
let _db = null; // sql.js Database instance

// ─── Compatibility wrapper matching better-sqlite3's synchronous API ──────────

class CompatStatement {
  constructor(sql) { this._sql = sql; }

  run(...params) {
    const args = params.flat();
    _db.run(this._sql, args.length ? args : undefined);
    const s = _db.prepare('SELECT last_insert_rowid() as id');
    s.step();
    const id = s.get()[0];
    s.free();
    _save();
    return { lastInsertRowid: id, changes: 1 };
  }

  get(...params) {
    const args = params.flat();
    const s = _db.prepare(this._sql);
    if (args.length) s.bind(args);
    if (!s.step()) { s.free(); return undefined; }
    const cols = s.getColumnNames();
    const row = s.get();
    s.free();
    return Object.fromEntries(cols.map((c, i) => [c, row[i]]));
  }

  all(...params) {
    const args = params.flat();
    const s = _db.prepare(this._sql);
    if (args.length) s.bind(args);
    const rows = [];
    let cols = null;
    while (s.step()) {
      if (!cols) cols = s.getColumnNames();
      const row = s.get();
      rows.push(Object.fromEntries(cols.map((c, i) => [c, row[i]])));
    }
    s.free();
    return rows;
  }
}

function _save() {
  const data = _db.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
}

// ─── Public DB interface (matches better-sqlite3 surface used in routes) ──────
const db = {
  prepare: (sql) => new CompatStatement(sql),
  exec:    (sql) => { _db.run(sql); _save(); },
  pragma:  ()    => {}, // no-op for sql.js
};

// ─── Async initialiser — call once at server startup ─────────────────────────
async function initDb() {
  const SQL = await initSqlJs({
    locateFile: file => path.join(__dirname, 'node_modules', 'sql.js', 'dist', file),
  });

  _db = fs.existsSync(DB_PATH)
    ? new SQL.Database(fs.readFileSync(DB_PATH))
    : new SQL.Database();

  // Pragmas
  _db.run('PRAGMA foreign_keys = ON;');

  // Schema — run each statement individually for maximum compatibility
  const statements = [
    `CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'Worker',
      phone TEXT,
      avatar_color TEXT DEFAULT '#F59E0B',
      created_at DATETIME DEFAULT (datetime('now')),
      last_seen DATETIME DEFAULT (datetime('now'))
    )`,
    `CREATE TABLE IF NOT EXISTS channels (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      description TEXT,
      created_by INTEGER,
      created_at DATETIME DEFAULT (datetime('now'))
    )`,
    `CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      channel_id INTEGER NOT NULL,
      sender_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      created_at DATETIME DEFAULT (datetime('now'))
    )`,
    `CREATE TABLE IF NOT EXISTS direct_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      from_user INTEGER NOT NULL,
      to_user INTEGER NOT NULL,
      content TEXT NOT NULL,
      read INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT (datetime('now'))
    )`,
    `CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      location TEXT,
      description TEXT,
      status TEXT DEFAULT 'active',
      deadline DATE,
      created_by INTEGER,
      created_at DATETIME DEFAULT (datetime('now'))
    )`,
    `CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      assigned_to INTEGER,
      priority TEXT DEFAULT 'medium',
      status TEXT DEFAULT 'todo',
      due_date DATE,
      created_at DATETIME DEFAULT (datetime('now'))
    )`,
    `CREATE TABLE IF NOT EXISTS announcements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      author_id INTEGER,
      created_at DATETIME DEFAULT (datetime('now'))
    )`,
  ];

  for (const stmt of statements) _db.run(stmt);
  _save();

  // Seed default channels
  const channelCount = db.prepare('SELECT COUNT(*) as c FROM channels').get().c;
  if (channelCount === 0) {
    const ins = db.prepare('INSERT INTO channels (name, description) VALUES (?, ?)');
    ins.run('general',       'General team discussion');
    ins.run('safety',        'Safety alerts and protocols');
    ins.run('materials',     'Material requests and supply updates');
    ins.run('daily-updates', 'Daily progress and shift updates');
    console.log('✅ Default channels seeded');
  }

  console.log('✅ Database ready');
  return db;
}

module.exports = db;
module.exports.initDb = initDb;
