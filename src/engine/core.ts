import type { Database, SqlJsStatic } from 'sql.js';
import type { RunOutput, SchemaInfo, SchemaTable, SqlValue, StatementResult } from './types';

export type DatasetSource = (id: string) => string;

/**
 * Owns the sql.js module and caches built dataset images so every
 * fresh database is a cheap byte-copy instead of re-running seed SQL.
 */
export class Engine {
  private readonly images = new Map<string, Uint8Array>();

  constructor(
    readonly SQL: SqlJsStatic,
    private readonly datasetSql: DatasetSource,
  ) {}

  /** Open a brand new database for `dataset`, with optional extra setup SQL applied. */
  open(dataset: string, setup?: string): Database {
    const key = `${dataset}\u0000${setup ?? ''}`;
    let image = this.images.get(key);
    if (!image) {
      const db = new this.SQL.Database();
      db.exec(this.datasetSql(dataset));
      // Setup SQL always runs with foreign keys OFF (whatever the dataset script left behind), so
      // authors can stage deliberately inconsistent data. Learner and solution SQL run with them ON.
      db.exec('PRAGMA foreign_keys = OFF;');
      if (setup) db.exec(setup);
      image = db.export();
      db.close();
      this.images.set(key, image);
    }
    const db = new this.SQL.Database(image);
    db.exec('PRAGMA foreign_keys = ON;');
    return db;
  }

  openBytes(bytes: Uint8Array): Database {
    const db = new this.SQL.Database(bytes);
    db.exec('PRAGMA foreign_keys = ON;');
    return db;
  }
}

function totalChanges(db: Database): number {
  const r = db.exec('SELECT total_changes()');
  return Number(r[0]?.values[0]?.[0] ?? 0);
}

function firstStatement(remaining: string): string {
  const idx = remaining.indexOf(';');
  return (idx === -1 ? remaining : remaining.slice(0, idx + 1)).trim();
}

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/**
 * Run one or more SQL statements, collecting every statement's result.
 * Stops at the first error (like a real SQL console).
 */
export function runSql(db: Database, sql: string, maxRows = Number.POSITIVE_INFINITY): RunOutput {
  const statements: StatementResult[] = [];
  const t0 = now();
  let current = '';
  try {
    const it = db.iterateStatements(sql);
    for (;;) {
      // If preparing the next statement fails, report the text that was about to run.
      current = firstStatement(it.getRemainingSQL());
      const next = it.next();
      if (next.done) break;
      const stmt = next.value;
      current = stmt.getSQL();
      try {
        const before = totalChanges(db);
        const columns = stmt.getColumnNames();
        const rows: SqlValue[][] = [];
        let rowCount = 0;
        while (stmt.step()) {
          rowCount++;
          if (rows.length < maxRows) rows.push(stmt.get() as SqlValue[]);
        }
        const after = totalChanges(db);
        statements.push({
          sql: current.trim(),
          columns,
          rows,
          rowCount,
          rowsModified: after - before,
          isQuery: columns.length > 0,
          truncated: rowCount > rows.length,
        });
      } finally {
        stmt.free();
      }
    }
    return { ok: true, statements, ms: now() - t0 };
  } catch (e) {
    return {
      ok: false,
      statements,
      ms: now() - t0,
      error: e instanceof Error ? e.message : String(e),
      failedSql: current.trim() || undefined,
    };
  }
}

/** The result set a learner "sees": the last statement that returned columns. */
export function lastResult(out: RunOutput): StatementResult | undefined {
  for (let i = out.statements.length - 1; i >= 0; i--) {
    if (out.statements[i].isQuery) return out.statements[i];
  }
  return undefined;
}

const q = (name: string) => `"${name.replace(/"/g, '""')}"`;

export function getSchema(db: Database): SchemaInfo {
  const objects = db.exec(
    `SELECT name, type, tbl_name, sql FROM sqlite_schema
     WHERE name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'view' THEN 1 ELSE 2 END, name`,
  )[0];
  const tables: SchemaTable[] = [];
  const indexes: SchemaInfo['indexes'] = [];
  const triggers: SchemaInfo['triggers'] = [];
  for (const row of objects?.values ?? []) {
    const [name, type, tbl, sql] = row as [string, string, string, string | null];
    if (type === 'index') {
      indexes.push({ name, table: tbl, sql });
      continue;
    }
    if (type === 'trigger') {
      triggers.push({ name, table: tbl, sql: sql ?? '' });
      continue;
    }
    if (type !== 'table' && type !== 'view') continue;
    const info = db.exec(`PRAGMA table_info(${q(name)})`)[0];
    const fks = type === 'table' ? db.exec(`PRAGMA foreign_key_list(${q(name)})`)[0] : undefined;
    let rowCount: number | null = null;
    if (type === 'table') {
      try {
        rowCount = Number(db.exec(`SELECT count(*) FROM ${q(name)}`)[0]?.values[0]?.[0] ?? 0);
      } catch {
        rowCount = null;
      }
    }
    tables.push({
      name,
      kind: type,
      sql: sql ?? '',
      rowCount,
      columns: (info?.values ?? []).map((c) => ({
        name: String(c[1]),
        type: String(c[2] ?? ''),
        notnull: c[3] === 1,
        dflt: c[4] == null ? null : String(c[4]),
        pk: Number(c[5]),
      })),
      foreignKeys: (fks?.values ?? []).map((f) => ({
        table: String(f[2]),
        from: String(f[3]),
        to: f[4] == null ? 'id' : String(f[4]),
      })),
    });
  }
  return { tables, indexes, triggers };
}
