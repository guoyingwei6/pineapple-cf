export interface SqlStatement {
  sql: string;
  params: unknown[];
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<void>;
}

export interface PreparedStatement extends SqlStatement {
  bind(...params: unknown[]): SqlStatement;
}

export interface SqliteDb {
  prepare(sql: string): PreparedStatement;
  batch(stmts: SqlStatement[]): Promise<void>;
}

export function initVaultSchema(sql: SqlStorage): void {
  sql.exec(`
    CREATE TABLE IF NOT EXISTS cal_collections (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      color TEXT NOT NULL DEFAULT '#007AFF',
      components TEXT NOT NULL DEFAULT 'VEVENT',
      ctag INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    INSERT OR IGNORE INTO cal_collections (
      id, slug, display_name, description, color, components, ctag, created_at, updated_at
    ) VALUES
      ('col-calendar', 'calendar', '日历', '默认日历', '#007AFF', 'VEVENT', 1, unixepoch(), unixepoch()),
      ('col-reminders', 'reminders', '提醒事项', '默认提醒清单', '#FF9500', 'VTODO', 1, unixepoch(), unixepoch());

    CREATE TABLE IF NOT EXISTS cal_items (
      id TEXT PRIMARY KEY,
      collection_slug TEXT NOT NULL,
      href_name TEXT NOT NULL,
      uid TEXT NOT NULL,
      component_type TEXT NOT NULL,
      ical_data TEXT NOT NULL,
      etag TEXT NOT NULL,
      dtstart TEXT,
      dtend TEXT,
      summary TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      UNIQUE(collection_slug, href_name)
    );

    CREATE INDEX IF NOT EXISTS idx_cal_items_collection ON cal_items(collection_slug);

    CREATE TABLE IF NOT EXISTS cal_changes (
      seq INTEGER PRIMARY KEY AUTOINCREMENT,
      collection_slug TEXT NOT NULL,
      href_name TEXT NOT NULL,
      deleted INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_cal_changes_col_seq ON cal_changes(collection_slug, seq);

    CREATE TABLE IF NOT EXISTS note_folders (
      name TEXT PRIMARY KEY,
      created_at INTEGER NOT NULL
    );

    INSERT OR IGNORE INTO note_folders (name, created_at) VALUES ('Inbox', unixepoch());

    CREATE TABLE IF NOT EXISTS notes (
      id TEXT PRIMARY KEY,
      folder TEXT NOT NULL DEFAULT 'Inbox',
      filename TEXT NOT NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL DEFAULT '',
      pinned INTEGER NOT NULL DEFAULT 0,
      etag TEXT NOT NULL,
      deleted_at INTEGER,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_notes_active_order ON notes(deleted_at, pinned DESC, updated_at DESC);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_notes_path_active ON notes(folder, filename) WHERE deleted_at IS NULL;

    CREATE TABLE IF NOT EXISTS note_revisions (
      id TEXT PRIMARY KEY,
      note_id TEXT NOT NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      saved_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_note_revisions_note_saved ON note_revisions(note_id, saved_at DESC);
  `);
}

function makeStmt(storage: DurableObjectStorage, sql: string, params: unknown[]): SqlStatement {
  return {
    sql,
    params,
    all<T = Record<string, unknown>>() {
      const results = storage.sql.exec(sql, ...params).toArray() as T[];
      return Promise.resolve({ results });
    },
    first<T = Record<string, unknown>>() {
      const results = storage.sql.exec(sql, ...params).toArray() as T[];
      return Promise.resolve(results[0] ?? null);
    },
    run() {
      storage.sql.exec(sql, ...params).toArray();
      return Promise.resolve();
    },
  };
}

/** Wraps Durable Object SQLite storage with a D1-compatible async interface and atomic batching. */
export function createSqliteDb(storage: DurableObjectStorage): SqliteDb {
  return {
    prepare(sql: string): PreparedStatement {
      const base = makeStmt(storage, sql, []);
      return {
        ...base,
        bind(...params: unknown[]) {
          return makeStmt(storage, sql, params);
        },
      };
    },
    batch(stmts: SqlStatement[]): Promise<void> {
      storage.transactionSync(() => {
        for (const stmt of stmts) {
          storage.sql.exec(stmt.sql, ...stmt.params).toArray();
        }
      });
      return Promise.resolve();
    },
  };
}
