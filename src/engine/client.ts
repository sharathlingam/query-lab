import type { WorkerEnvelope, WorkerReply, WorkerRequest, WorkerResponseData } from './protocol';
import type { GradeRequest, GradeResult, ResultSet, RunOutput, SchemaInfo } from './types';

export const QUERY_TIMEOUT_MS = 4000;
export const DISPLAY_ROW_LIMIT = 1000;

export class TimeoutError extends Error {
  constructor() {
    super(`Query timed out after ${QUERY_TIMEOUT_MS / 1000}s and was stopped.`);
  }
}

type Pending = { resolve: (d: WorkerResponseData) => void; reject: (e: Error) => void; timer: ReturnType<typeof setTimeout> };

/**
 * Promise wrapper around the SQL worker. If a query runs too long the worker is
 * terminated and replaced; all sessions are lost and `generation` increments so
 * callers can tell their database was reset.
 */
class SqlClient {
  private worker: Worker | null = null;
  private nextId = 1;
  private pending = new Map<number, Pending>();
  generation = 0;
  /** False until the worker has answered once (wasm + dataset loading can take a few seconds). */
  private warmed = false;
  private listeners = new Set<() => void>();

  private ensureWorker(): Worker {
    if (!this.worker) {
      this.worker = new Worker(new URL('./sql.worker.ts', import.meta.url), { type: 'module' });
      this.worker.onmessage = (e: MessageEvent<WorkerReply>) => {
        this.warmed = true;
        const p = this.pending.get(e.data.id);
        if (!p) return;
        clearTimeout(p.timer);
        this.pending.delete(e.data.id);
        if (e.data.ok) p.resolve(e.data.data);
        else p.reject(new Error(e.data.error));
      };
    }
    return this.worker;
  }

  private restart() {
    this.worker?.terminate();
    this.worker = null;
    this.warmed = false;
    for (const p of this.pending.values()) {
      clearTimeout(p.timer);
      p.reject(new TimeoutError());
    }
    this.pending.clear();
    this.generation++;
    this.listeners.forEach((l) => l());
  }

  /** Subscribe to worker restarts (all session databases were reset). */
  onRestart(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private call(req: WorkerRequest, timeout = QUERY_TIMEOUT_MS, transfer: Transferable[] = []): Promise<WorkerResponseData> {
    const worker = this.ensureWorker();
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      // Until the worker has replied once, calls also pay for wasm + dataset load.
      const ms = this.warmed ? timeout : timeout + 10000;
      const timer = setTimeout(() => this.restart(), ms);
      this.pending.set(id, { resolve, reject, timer });
      const env: WorkerEnvelope = { id, req };
      worker.postMessage(env, transfer);
    });
  }

  async run(session: string, dataset: string, sql: string, setup?: string): Promise<{ out: RunOutput; schema: SchemaInfo }> {
    const d = await this.call({ type: 'run', session, dataset, setup, sql, maxRows: DISPLAY_ROW_LIMIT });
    if (d.type !== 'run') throw new Error('bad reply');
    return d;
  }

  async schema(session: string, dataset: string, setup?: string): Promise<SchemaInfo> {
    const d = await this.call({ type: 'schema', session, dataset, setup });
    if (d.type !== 'schema') throw new Error('bad reply');
    return d.schema;
  }

  async reset(session: string, dataset: string, setup?: string): Promise<void> {
    await this.call({ type: 'reset', session, dataset, setup });
  }

  close(session: string): void {
    if (this.worker) void this.call({ type: 'close', session }).catch(() => {});
  }

  async load(session: string, bytes: Uint8Array): Promise<void> {
    await this.call({ type: 'load', session, bytes }, 15000);
  }

  async export(session: string): Promise<Uint8Array> {
    const d = await this.call({ type: 'export', session }, 15000);
    if (d.type !== 'export') throw new Error('bad reply');
    return d.bytes;
  }

  async grade(req: GradeRequest): Promise<GradeResult> {
    const d = await this.call({ type: 'grade', req }, QUERY_TIMEOUT_MS * 2);
    if (d.type !== 'grade') throw new Error('bad reply');
    return d.result;
  }

  async expected(dataset: string, solution: string, setup?: string): Promise<ResultSet> {
    const d = await this.call({ type: 'expected', dataset, setup, solution });
    if (d.type !== 'expected') throw new Error('bad reply');
    return d.result;
  }
}

export const sqlClient = new SqlClient();
