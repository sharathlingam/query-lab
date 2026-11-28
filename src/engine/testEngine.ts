import initSqlJs from 'sql.js';
import { datasetSql } from '../data/datasets';
import { Engine } from './core';

let enginePromise: Promise<Engine> | undefined;

/** Shared Node-side engine for tests (sql.js finds its wasm in node_modules). */
export function testEngine(): Promise<Engine> {
  enginePromise ??= initSqlJs({ useOldExtensionFunctions: false }).then((SQL) => new Engine(SQL, datasetSql));
  return enginePromise;
}
