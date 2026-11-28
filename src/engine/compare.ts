import type { CompareResult, ResultSet, SqlValue } from './types';

export interface CompareOptions {
  ordered?: boolean;
  checkColumnNames?: boolean;
}

const NUMERIC = /^\s*-?\d+(\.\d+)?\s*$/;
const MAX_DIFF_ROWS = 20;

/** Canonical key for one cell. Numbers and numeric strings compare by value; floats tolerate rounding noise. */
export function cellKey(v: SqlValue): string {
  if (v === null || v === undefined) return 'null';
  if (v instanceof Uint8Array) return `b:${Array.from(v, (b) => b.toString(16).padStart(2, '0')).join('')}`;
  if (typeof v === 'number') return numKey(v);
  if (NUMERIC.test(v)) return numKey(Number(v));
  return `s:${v}`;
}

function numKey(n: number): string {
  if (Number.isInteger(n)) return `n:${n}`;
  // 10 significant digits absorbs binary floating-point noise (0.1 + 0.2) but keeps real differences (2.67 vs 2.6667).
  return `n:${Number(n.toPrecision(10))}`;
}

const rowKey = (row: SqlValue[]) => row.map(cellKey).join('\u0001');

function multiset(rows: SqlValue[][]): Map<string, { count: number; row: SqlValue[] }> {
  const m = new Map<string, { count: number; row: SqlValue[] }>();
  for (const r of rows) {
    const k = rowKey(r);
    const e = m.get(k);
    if (e) e.count++;
    else m.set(k, { count: 1, row: r });
  }
  return m;
}

function diff(expected: SqlValue[][], actual: SqlValue[][]) {
  const exp = multiset(expected);
  const act = multiset(actual);
  const missing: SqlValue[][] = [];
  const extra: SqlValue[][] = [];
  for (const [k, e] of exp) {
    const n = e.count - (act.get(k)?.count ?? 0);
    for (let i = 0; i < n && missing.length < MAX_DIFF_ROWS; i++) missing.push(e.row);
  }
  for (const [k, a] of act) {
    const n = a.count - (exp.get(k)?.count ?? 0);
    for (let i = 0; i < n && extra.length < MAX_DIFF_ROWS; i++) extra.push(a.row);
  }
  return { missing, extra };
}

const lower = (cols: string[]) => cols.map((c) => c.toLowerCase());
const list = (cols: string[]) => cols.map((c) => `\`${c}\``).join(', ');

export function compareResults(expected: ResultSet, actual: ResultSet, opts: CompareOptions = {}): CompareResult {
  const none = { missing: [], extra: [] };

  if (expected.columns.length !== actual.columns.length) {
    return {
      equal: false,
      reason: 'columns',
      message: `Expected ${expected.columns.length} column(s) (${list(expected.columns)}) but your query returned ${actual.columns.length} (${list(actual.columns)}).`,
      ...none,
    };
  }

  let actualRows = actual.rows;
  let columnNote = '';
  const expNames = lower(expected.columns);
  const actNames = lower(actual.columns);
  const sameNameSet = [...expNames].sort().join() === [...actNames].sort().join();
  const namesInOrder = expNames.join() === actNames.join();

  if (opts.checkColumnNames && !namesInOrder && !sameNameSet) {
    return {
      equal: false,
      reason: 'columnNames',
      message: `Column names should be ${list(expected.columns)} — yours are ${list(actual.columns)}. Use AS to rename columns.`,
      ...none,
    };
  }

  // Same names, different order: check whether the data would match if the columns were reordered.
  if (!namesInOrder && sameNameSet && new Set(expNames).size === expNames.length) {
    const idx = expNames.map((n) => actNames.indexOf(n));
    const reordered = actual.rows.map((r) => idx.map((i) => r[i]));
    const d = diff(expected.rows, reordered);
    if (d.missing.length === 0 && d.extra.length === 0) {
      return {
        equal: false,
        reason: 'columnOrder',
        message: `Right data, wrong column order. Expected columns in this order: ${list(expected.columns)}.`,
        ...none,
      };
    }
    actualRows = reordered;
    columnNote = ` (Note: your columns are in a different order — expected ${list(expected.columns)}. Rows below are shown in the expected column order.)`;
  }

  const { missing, extra } = diff(expected.rows, actualRows);
  if (missing.length || extra.length) {
    const countMsg =
      expected.rows.length !== actualRows.length
        ? `Expected ${expected.rows.length} row(s) but got ${actualRows.length}.`
        : `Row count matches (${actualRows.length}) but some values differ.`;
    return {
      equal: false,
      reason: expected.rows.length !== actualRows.length ? 'rowCount' : 'values',
      message: countMsg + columnNote,
      missing,
      extra,
    };
  }

  if (opts.ordered) {
    for (let i = 0; i < expected.rows.length; i++) {
      if (rowKey(expected.rows[i]) !== rowKey(actualRows[i])) {
        return {
          equal: false,
          reason: 'order',
          message: `All the right rows are there, but in the wrong order (first difference at row ${i + 1}). Check your ORDER BY.${columnNote}`,
          ...none,
        };
      }
    }
  }

  return { equal: true, message: 'Results match.', ...none };
}
