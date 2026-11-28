/// <reference lib="webworker" />
import initSqlJs from 'sql.js';
import wasmUrl from 'sql.js/dist/sql-wasm-browser.wasm?url';
import type { Database } from 'sql.js';
import { datasetSql } from '../data/datasets';
import { Engine, getSchema, runSql } from './core';
import { expectedResult, grade } from './grade';
import type { WorkerEnvelope, WorkerReply, WorkerRequest, WorkerResponseData } from './protocol';

const enginePromise = initSqlJs({ locateFile: () => wasmUrl, useOldExtensionFunctions: false }).then(
  (SQL) => new Engine(SQL, datasetSql),
);

/** Long-lived databases, one per editor/playground, so state persists between runs. */
const sessions = new Map<string, Database>();

function session(engine: Engine, id: string, dataset: string, setup?: string): Database {
  let db = sessions.get(id);
  if (!db) {
    db = engine.open(dataset, setup);
    sessions.set(id, db);
  }
  return db;
}

async function handle(req: WorkerRequest): Promise<WorkerResponseData> {
  const engine = await enginePromise;
  switch (req.type) {
    case 'run': {
      const db = session(engine, req.session, req.dataset, req.setup);
      const out = runSql(db, req.sql, req.maxRows);
      return { type: 'run', out, schema: getSchema(db) };
    }
    case 'schema':
      return { type: 'schema', schema: getSchema(session(engine, req.session, req.dataset, req.setup)) };
    case 'reset': {
      sessions.get(req.session)?.close();
      sessions.delete(req.session);
      session(engine, req.session, req.dataset, req.setup);
      return { type: 'ok' };
    }
    case 'close':
      sessions.get(req.session)?.close();
      sessions.delete(req.session);
      return { type: 'ok' };
    case 'load': {
      sessions.get(req.session)?.close();
      sessions.set(req.session, engine.openBytes(req.bytes));
      return { type: 'ok' };
    }
    case 'export': {
      const db = sessions.get(req.session);
      if (!db) throw new Error('No such session');
      const bytes = db.export();
      db.exec('PRAGMA foreign_keys = ON;'); // export() reopens the connection, which resets pragmas
      return { type: 'export', bytes };
    }
    case 'grade':
      return { type: 'grade', result: grade(engine, req.req) };
    case 'expected':
      return { type: 'expected', result: expectedResult(engine, req) };
  }
}

self.onmessage = async (e: MessageEvent<WorkerEnvelope>) => {
  const { id, req } = e.data;
  let reply: WorkerReply;
  try {
    reply = { id, ok: true, data: await handle(req) };
  } catch (err) {
    reply = { id, ok: false, error: err instanceof Error ? err.message : String(err) };
  }
  self.postMessage(reply);
};
