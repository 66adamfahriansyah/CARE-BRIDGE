import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let dbInstance: DatabaseSync | null = null;
let currentDbPath: string | null = null;

function resolveSchemaPath(): string {
  const candidates = [
    path.resolve(__dirname, 'schema.sql'),
    path.resolve(process.cwd(), 'server', 'db', 'schema.sql'),
    path.resolve(__dirname, '..', 'server', 'db', 'schema.sql'),
    path.resolve(__dirname, '..', '..', 'server', 'db', 'schema.sql'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return candidates[1];
}

function ensureColumn(db: DatabaseSync, table: string, col: string, ddl: string): void {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === col)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${ddl};`);
  }
}

export function getDb(overridePath?: string): DatabaseSync {
  if (!overridePath && dbInstance) {
    return dbInstance;
  }

  const defaultDbPath = process.env.VERCEL
    ? path.join(os.tmpdir(), 'carebridge.db')
    : path.resolve(process.cwd(), 'data', 'carebridge.db');

  const targetPath =
    overridePath ??
    process.env.CARE_BRIDGE_DB_PATH ??
    defaultDbPath;

  if (dbInstance && currentDbPath === targetPath) {
    return dbInstance;
  }

  if (dbInstance) {
    dbInstance.close();
  }

  if (targetPath !== ':memory:') {
    const dir = path.dirname(targetPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  const db = new DatabaseSync(targetPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (targetPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }

  // Always check and add any missing columns BEFORE schema.sql indexes on new columns run on legacy DBs
  const hasScreeningTable = db
    .prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name='screening_sessions'`)
    .get();
  if (hasScreeningTable) {
    ensureColumn(db, 'screening_sessions', 'safety_status', "safety_status TEXT NOT NULL DEFAULT 'aman'");
    ensureColumn(
      db,
      'screening_sessions',
      'emotional_state',
      "emotional_state TEXT NOT NULL DEFAULT 'cemas_sedih_ringan'",
    );
    ensureColumn(db, 'screening_sessions', 'sleep_difficulty', "sleep_difficulty TEXT NOT NULL DEFAULT 'kadang'");
    ensureColumn(db, 'screening_sessions', 'practical_needs_json', "practical_needs_json TEXT NOT NULL DEFAULT '[]'");
    ensureColumn(db, 'screening_sessions', 'matched_rules_json', "matched_rules_json TEXT NOT NULL DEFAULT '[]'");
    ensureColumn(db, 'screening_sessions', 'client_code', 'client_code TEXT');
    ensureColumn(db, 'screening_sessions', 'access_pin_hash', 'access_pin_hash TEXT');
    ensureColumn(db, 'screening_sessions', 'request_id', 'request_id TEXT');
    ensureColumn(db, 'screening_sessions', 'wave_number', 'wave_number INTEGER NOT NULL DEFAULT 1');
    ensureColumn(db, 'screening_sessions', 'assessment_type', "assessment_type TEXT NOT NULL DEFAULT 'awal'");
    ensureColumn(db, 'screening_sessions', 'additional_notes', "additional_notes TEXT NOT NULL DEFAULT ''");
    ensureColumn(db, 'screening_sessions', 'analysis_json', "analysis_json TEXT NOT NULL DEFAULT '{}'");
  }

  const hasSupportRequestsTable = db
    .prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name='support_requests'`)
    .get();
  if (hasSupportRequestsTable) {
    ensureColumn(db, 'support_requests', 'client_code', 'client_code TEXT');
  }

  const hasSupervisionsTable = db
    .prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name='supervision_requests'`)
    .get();
  if (hasSupervisionsTable) {
    ensureColumn(db, 'supervision_requests', 'supervision_type', "supervision_type TEXT NOT NULL DEFAULT 'terjadwal'");
  }

  const schemaSql = fs.readFileSync(resolveSchemaPath(), 'utf-8');
  db.exec(schemaSql);

  const nowIso = new Date().toISOString();
  for (const version of [1, 2, 3]) {
    const existing = db
      .prepare('SELECT version FROM schema_migrations WHERE version = ?')
      .get(version) as { version: number } | undefined;
    if (!existing) {
      db.prepare('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)').run(
        version,
        nowIso,
      );
    }
  }

  // Non-destructive backfill for any legacy v2 rows missing client_code or request_id links
  db.exec(`
    UPDATE support_requests
    SET client_code = REPLACE(anonymous_code, 'Pengguna #', 'CB-')
    WHERE client_code IS NULL AND anonymous_code LIKE 'Pengguna #%';

    UPDATE screening_sessions
    SET client_code = REPLACE(anonymous_code, 'Pengguna #', 'CB-')
    WHERE client_code IS NULL AND anonymous_code LIKE 'Pengguna #%';

    UPDATE screening_sessions
    SET request_id = (
      SELECT sr.id FROM support_requests sr
      WHERE sr.screening_session_id = screening_sessions.id
      LIMIT 1
    )
    WHERE request_id IS NULL;
  `);

  dbInstance = db;
  currentDbPath = targetPath;
  return db;
}

export function closeDb(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
    currentDbPath = null;
  }
}

export function withTransaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE;');
  try {
    const result = fn();
    db.exec('COMMIT;');
    return result;
  } catch (error) {
    db.exec('ROLLBACK;');
    throw error;
  }
}

export function queryOne<T>(
  db: DatabaseSync,
  sql: string,
  ...params: Array<string | number | null>
): T | undefined {
  return db.prepare(sql).get(...params) as unknown as T | undefined;
}

export function queryAll<T>(
  db: DatabaseSync,
  sql: string,
  ...params: Array<string | number | null>
): T[] {
  return db.prepare(sql).all(...params) as unknown as T[];
}
