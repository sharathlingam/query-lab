export type SqlValue = number | string | Uint8Array | null;

export interface StatementResult {
  sql: string;
  columns: string[];
  rows: SqlValue[][];
  /** Total rows produced (may exceed rows.length when truncated). */
  rowCount: number;
  rowsModified: number;
  /** True when the statement produced a result set (SELECT, RETURNING, PRAGMA...). */
  isQuery: boolean;
  truncated: boolean;
}

export interface RunOutput {
  ok: boolean;
  statements: StatementResult[];
  ms: number;
  error?: string;
  /** SQL text of the statement that failed, when known. */
  failedSql?: string;
}

export interface ResultSet {
  columns: string[];
  rows: SqlValue[][];
}

export interface SchemaColumn {
  name: string;
  type: string;
  notnull: boolean;
  pk: number;
  dflt: string | null;
}

export interface SchemaForeignKey {
  from: string;
  table: string;
  to: string;
}

export interface SchemaTable {
  name: string;
  kind: 'table' | 'view';
  columns: SchemaColumn[];
  foreignKeys: SchemaForeignKey[];
  rowCount: number | null;
  sql: string;
}

export interface SchemaInfo {
  tables: SchemaTable[];
  indexes: { name: string; table: string; sql: string | null }[];
  triggers: { name: string; table: string; sql: string }[];
}

export interface ResultCheck {
  kind: 'result';
  /** Row order matters (the task asks for sorted output). */
  ordered?: boolean;
  /** Column names (aliases) must match the reference solution. */
  checkColumnNames?: boolean;
}

export interface Probe {
  sql: string;
  /** Human-readable description shown when this probe fails. */
  label: string;
}

export interface StateCheck {
  kind: 'state';
  /** Queries run after the learner SQL and after the reference solution; outcomes must match. */
  probes: Probe[];
}

export type Check = ResultCheck | StateCheck;

export interface GradeRequest {
  dataset: string;
  setup?: string;
  learnerSql: string;
  solution: string;
  check: Check;
}

export interface CompareResult {
  equal: boolean;
  reason?: 'columns' | 'columnNames' | 'columnOrder' | 'rowCount' | 'values' | 'order';
  message: string;
  missing: SqlValue[][];
  extra: SqlValue[][];
}

export interface ErrorHelp {
  title: string;
  explanation: string;
  suggestions: string[];
}

export interface GradeResult {
  passed: boolean;
  /** One-line verdict. */
  summary: string;
  /** Extra detail lines (why it failed, what to look at). */
  details: string[];
  learner: RunOutput;
  learnerResult?: ResultSet;
  expected?: ResultSet;
  comparison?: CompareResult;
  errorHelp?: ErrorHelp;
}
