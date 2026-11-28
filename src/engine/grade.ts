import { compareResults } from './compare';
import { Engine, getSchema, lastResult, runSql } from './core';
import { explainError } from './explainError';
import type { GradeRequest, GradeResult, ResultSet, RunOutput, StateCheck } from './types';

export class AuthoringError extends Error {}

function solutionOutput(engine: Engine, req: GradeRequest) {
  const db = engine.open(req.dataset, req.setup);
  try {
    const out = runSql(db, req.solution);
    if (!out.ok) throw new AuthoringError(`Reference solution failed: ${out.error}`);
    return { db, out };
  } catch (e) {
    db.close();
    throw e;
  }
}

/** Run the reference solution and return the result set the learner should reproduce. */
export function expectedResult(engine: Engine, req: Pick<GradeRequest, 'dataset' | 'setup' | 'solution'>): ResultSet {
  const { db, out } = solutionOutput(engine, { ...req, learnerSql: '', check: { kind: 'result' } });
  db.close();
  const r = lastResult(out);
  if (!r) throw new AuthoringError('Reference solution returned no result set');
  return { columns: r.columns, rows: r.rows };
}

function failOnError(engine: Engine, req: GradeRequest, learner: RunOutput): GradeResult {
  const db = engine.open(req.dataset, req.setup);
  const schema = getSchema(db);
  db.close();
  const help = explainError(learner.error ?? '', schema, req.learnerSql);
  return {
    passed: false,
    summary: 'Your SQL raised an error.',
    details: [learner.error ?? 'Unknown error'],
    learner,
    errorHelp: help,
  };
}

export function grade(engine: Engine, req: GradeRequest): GradeResult {
  if (!req.learnerSql.trim()) {
    return {
      passed: false,
      summary: 'Write some SQL first.',
      details: [],
      learner: { ok: true, statements: [], ms: 0 },
    };
  }
  return req.check.kind === 'result' ? gradeResult(engine, req) : gradeState(engine, req, req.check);
}

function gradeResult(engine: Engine, req: GradeRequest): GradeResult {
  if (req.check.kind !== 'result') throw new Error('unreachable');
  const expected = expectedResult(engine, req);

  const db = engine.open(req.dataset, req.setup);
  const learner = runSql(db, req.learnerSql);
  db.close();
  if (!learner.ok) return { ...failOnError(engine, req, learner), expected };

  const last = lastResult(learner);
  if (!last) {
    return {
      passed: false,
      summary: 'Your SQL ran, but returned no result set.',
      details: ['This challenge expects a query that returns rows — usually a SELECT.'],
      learner,
      expected,
    };
  }
  const learnerResult = { columns: last.columns, rows: last.rows };
  const comparison = compareResults(expected, learnerResult, req.check);
  return {
    passed: comparison.equal,
    summary: comparison.equal ? 'Correct! Your result matches.' : 'Not quite.',
    details: comparison.equal ? [] : [comparison.message],
    learner,
    learnerResult,
    expected,
    comparison,
  };
}

/** Coarse error category used to compare why two databases rejected the same probe. */
export function errorKind(message: string): 'constraint' | 'missing' | 'other' {
  if (/constraint failed|datatype mismatch|cannot store/i.test(message)) return 'constraint';
  if (/no such (table|column|index|view|function)|has no column named/i.test(message)) return 'missing';
  return 'other';
}

type ProbeOutcome = { ok: true; result: ResultSet } | { ok: false; error: string };

function runProbe(db: ReturnType<Engine['open']>, sql: string): ProbeOutcome {
  const out = runSql(db, sql);
  if (!out.ok) return { ok: false, error: out.error ?? 'error' };
  const r = lastResult(out);
  return { ok: true, result: r ? { columns: r.columns, rows: r.rows } : { columns: [], rows: [] } };
}

function gradeState(engine: Engine, req: GradeRequest, check: StateCheck): GradeResult {
  const { db: solDb } = solutionOutput(engine, req);
  const learnerDb = engine.open(req.dataset, req.setup);
  try {
    const learner = runSql(learnerDb, req.learnerSql);
    if (!learner.ok) return failOnError(engine, req, learner);

    for (const probe of check.probes) {
      const want = runProbe(solDb, probe.sql);
      const got = runProbe(learnerDb, probe.sql);
      if (!want.ok && !got.ok) {
        // Both rejected — but for the same kind of reason? A missing column must not pass for a CHECK constraint.
        if (errorKind(want.error) === errorKind(got.error)) continue;
        return {
          passed: false,
          summary: `Check failed: ${probe.label}`,
          details: [
            `This statement should be rejected by ${errorKind(want.error) === 'constraint' ? 'a constraint' : 'the database'}, but against your database it failed for a different reason: ${got.error}`,
            probe.sql,
          ],
          learner,
        };
      }
      if (!want.ok && got.ok) {
        return {
          passed: false,
          summary: `Check failed: ${probe.label}`,
          details: [
            'This statement should have been rejected by your schema, but it succeeded:',
            probe.sql,
          ],
          learner,
        };
      }
      if (want.ok && !got.ok) {
        return {
          passed: false,
          summary: `Check failed: ${probe.label}`,
          details: [`This check query failed against your database: ${got.error}`, probe.sql],
          learner,
        };
      }
      if (want.ok && got.ok) {
        const cmp = compareResults(want.result, got.result, { ordered: false });
        if (!cmp.equal) {
          return {
            passed: false,
            summary: `Check failed: ${probe.label}`,
            details: [cmp.message, `Checked with: ${probe.sql}`],
            learner,
            learnerResult: got.result,
            expected: want.result,
            comparison: cmp,
          };
        }
      }
    }
    return {
      passed: true,
      summary: `Correct! All ${check.probes.length} check(s) passed.`,
      details: [],
      learner,
    };
  } finally {
    solDb.close();
    learnerDb.close();
  }
}
