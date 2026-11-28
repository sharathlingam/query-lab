import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { sqlClient, TimeoutError } from '../../engine/client';
import type { RunOutput, SchemaInfo } from '../../engine/types';

export interface SessionState {
  out?: RunOutput;
  ranSql: string;
  schema?: SchemaInfo;
  running: boolean;
  notice?: string;
}

/**
 * A long-lived database in the worker (state persists across runs until reset).
 * `prefix` lets the playground page keep a stable session id.
 */
export function useSqlSession(dataset: string, setup?: string, prefix = 's', fixedId?: string) {
  const reactId = useId();
  const session = fixedId ?? `${prefix}${reactId}`;
  const [state, setState] = useState<SessionState>({ running: false, ranSql: '' });
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    sqlClient
      .schema(session, dataset, setup)
      .then((schema) => alive.current && setState((s) => ({ ...s, schema })))
      .catch(() => {});
    const off = sqlClient.onRestart(() => {
      if (alive.current) setState((s) => ({ ...s, notice: 'The database was reset because a query ran too long.' }));
    });
    return () => {
      alive.current = false;
      off();
      sqlClient.close(session);
    };
  }, [session, dataset, setup]);

  const run = useCallback(
    async (sql: string) => {
      if (!sql.trim()) return;
      setState((s) => ({ ...s, running: true, notice: undefined }));
      try {
        const { out, schema } = await sqlClient.run(session, dataset, sql, setup);
        if (alive.current) setState({ out, schema, running: false, ranSql: sql });
      } catch (e) {
        const msg = e instanceof TimeoutError ? 'interrupted: query timed out' : e instanceof Error ? e.message : String(e);
        if (alive.current)
          setState((s) => ({
            ...s,
            running: false,
            ranSql: sql,
            out: { ok: false, statements: [], ms: 0, error: msg },
          }));
      }
    },
    [session, dataset, setup],
  );

  const reset = useCallback(async () => {
    await sqlClient.reset(session, dataset, setup).catch(() => {});
    const schema = await sqlClient.schema(session, dataset, setup).catch(() => undefined);
    if (alive.current) setState({ running: false, ranSql: '', schema, notice: 'Database restored to its original state.' });
  }, [session, dataset, setup]);

  const refreshSchema = useCallback(async () => {
    const schema = await sqlClient.schema(session, dataset, setup).catch(() => undefined);
    if (alive.current) setState((s) => ({ ...s, schema }));
  }, [session, dataset, setup]);

  return { ...state, session, run, reset, refreshSchema, setState };
}
