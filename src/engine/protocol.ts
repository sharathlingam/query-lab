import type { GradeRequest, GradeResult, ResultSet, RunOutput, SchemaInfo } from './types';

/** Messages from the UI thread to the SQL worker. */
export type WorkerRequest =
  | { type: 'run'; session: string; dataset: string; setup?: string; sql: string; maxRows: number }
  | { type: 'schema'; session: string; dataset: string; setup?: string }
  | { type: 'reset'; session: string; dataset: string; setup?: string }
  | { type: 'close'; session: string }
  | { type: 'load'; session: string; bytes: Uint8Array }
  | { type: 'export'; session: string }
  | { type: 'grade'; req: GradeRequest }
  | { type: 'expected'; dataset: string; setup?: string; solution: string };

export type WorkerResponseData =
  | { type: 'run'; out: RunOutput; schema: SchemaInfo }
  | { type: 'schema'; schema: SchemaInfo }
  | { type: 'ok' }
  | { type: 'export'; bytes: Uint8Array }
  | { type: 'grade'; result: GradeResult }
  | { type: 'expected'; result: ResultSet };

export type WorkerEnvelope = { id: number; req: WorkerRequest };
export type WorkerReply = { id: number; ok: true; data: WorkerResponseData } | { id: number; ok: false; error: string };
