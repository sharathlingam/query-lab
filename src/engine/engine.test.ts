import { beforeAll, describe, expect, it } from 'vitest';
import { compareResults } from './compare';
import { Engine, getSchema, lastResult, runSql } from './core';
import { explainError, levenshtein } from './explainError';
import { grade } from './grade';
import { testEngine } from './testEngine';

let engine: Engine;
beforeAll(async () => {
  engine = await testEngine();
});

describe('runSql', () => {
  it('runs multiple statements and reports each', () => {
    const db = engine.open('empty');
    const out = runSql(db, `CREATE TABLE t(x); INSERT INTO t VALUES (1),(2),(3); UPDATE t SET x = x * 10 WHERE x > 1; SELECT * FROM t ORDER BY x;`);
    expect(out.ok).toBe(true);
    expect(out.statements).toHaveLength(4);
    expect(out.statements[1].rowsModified).toBe(3);
    expect(out.statements[2].rowsModified).toBe(2);
    expect(lastResult(out)?.rows).toEqual([[1], [20], [30]]);
  });

  it('stops at the first error and names the failing statement', () => {
    const db = engine.open('bookstore');
    const out = runSql(db, `SELECT 1; SELECT nope FROM books; SELECT 2;`);
    expect(out.ok).toBe(false);
    expect(out.error).toMatch(/no such column: nope/);
    expect(out.failedSql).toMatch(/SELECT nope FROM books/);
    expect(out.statements).toHaveLength(1);
  });

  it('truncates display rows but counts all', () => {
    const db = engine.open('bookstore');
    const out = runSql(db, 'SELECT * FROM order_items', 10);
    const r = lastResult(out)!;
    expect(r.rows).toHaveLength(10);
    expect(r.rowCount).toBeGreaterThan(300);
    expect(r.truncated).toBe(true);
  });

  it('gives every open() a fresh, isolated copy with foreign keys on', () => {
    const a = engine.open('bookstore');
    runSql(a, 'DELETE FROM reviews');
    const b = engine.open('bookstore');
    expect(lastResult(runSql(b, 'SELECT count(*) FROM reviews'))!.rows[0][0]).toBeGreaterThan(0);
    const fk = runSql(b, 'INSERT INTO books(title, author_id, category_id, price) VALUES (\'x\', 999, 1, 1)');
    expect(fk.ok).toBe(false);
    expect(fk.error).toMatch(/FOREIGN KEY/);
  });

  it('supports modern SQLite features used in the course', () => {
    const db = engine.open('empty');
    const out = runSql(
      db,
      `CREATE TABLE a(x); CREATE TABLE b(x); INSERT INTO a VALUES (1),(2); INSERT INTO b VALUES (2),(3);
       SELECT a.x, b.x, ceil(1.2), sum(a.x) OVER () FROM a FULL JOIN b ON a.x = b.x ORDER BY coalesce(a.x, b.x);`,
    );
    expect(out.ok).toBe(true);
    expect(lastResult(out)!.rows).toEqual([
      [1, null, 2, 3],
      [2, 2, 2, 3],
      [null, 3, 2, 3],
    ]);
  });
});

describe('getSchema', () => {
  it('describes tables, columns, keys and row counts', () => {
    const s = getSchema(engine.open('bookstore'));
    const books = s.tables.find((t) => t.name === 'books')!;
    expect(books.columns.map((c) => c.name)).toContain('price');
    expect(books.columns.find((c) => c.name === 'id')!.pk).toBe(1);
    expect(books.foreignKeys.map((f) => f.table).sort()).toEqual(['authors', 'categories', 'publishers']);
    expect(books.rowCount).toBe(60);
  });
});

describe('compareResults', () => {
  const exp = { columns: ['a', 'b'], rows: [[1, 'x'], [2, 'y'], [2, 'y']] };

  it('ignores order unless asked', () => {
    const act = { columns: ['a', 'b'], rows: [[2, 'y'], [1, 'x'], [2, 'y']] };
    expect(compareResults(exp, act).equal).toBe(true);
    const r = compareResults(exp, act, { ordered: true });
    expect(r.equal).toBe(false);
    expect(r.reason).toBe('order');
  });

  it('treats duplicates as a multiset', () => {
    const act = { columns: ['a', 'b'], rows: [[1, 'x'], [2, 'y']] };
    const r = compareResults(exp, act);
    expect(r.equal).toBe(false);
    expect(r.missing).toEqual([[2, 'y']]);
  });

  it('reports column count mismatches with expected names', () => {
    const r = compareResults(exp, { columns: ['a'], rows: [[1]] });
    expect(r.reason).toBe('columns');
    expect(r.message).toMatch(/`a`, `b`/);
  });

  it('detects right data in the wrong column order', () => {
    const r = compareResults(exp, { columns: ['b', 'a'], rows: [['x', 1], ['y', 2], ['y', 2]] });
    expect(r.reason).toBe('columnOrder');
  });

  it('checks aliases only when required', () => {
    const act = { columns: ['p', 'q'], rows: exp.rows };
    expect(compareResults(exp, act).equal).toBe(true);
    expect(compareResults(exp, act, { checkColumnNames: true }).reason).toBe('columnNames');
  });

  it('absorbs float noise but not real differences, and handles NULL', () => {
    const e = { columns: ['v'], rows: [[0.3], [null]] };
    expect(compareResults(e, { columns: ['v'], rows: [[0.1 + 0.2], [null]] }).equal).toBe(true);
    expect(compareResults({ columns: ['v'], rows: [[2.67]] }, { columns: ['v'], rows: [[2.6667]] }).equal).toBe(false);
    expect(compareResults(e, { columns: ['v'], rows: [[0.3], ['null']] }).equal).toBe(false);
  });

  it('compares numeric text with numbers by value', () => {
    expect(compareResults({ columns: ['y'], rows: [[2024]] }, { columns: ['y'], rows: [['2024']] }).equal).toBe(true);
  });
});

describe('grade', () => {
  it('passes a correct result query written differently from the solution', () => {
    const r = grade(engine, {
      dataset: 'bookstore',
      learnerSql: "select title from books where price>40 and category_id in (12,13,14,15) order by title",
      solution: 'SELECT b.title FROM books b WHERE b.price > 40 AND b.category_id BETWEEN 12 AND 15 ORDER BY b.title',
      check: { kind: 'result', ordered: true },
    });
    expect(r.summary).toMatch(/Correct/);
    expect(r.passed).toBe(true);
  });

  it('fails with a diff for a wrong filter', () => {
    const r = grade(engine, {
      dataset: 'bookstore',
      learnerSql: 'SELECT title FROM books WHERE price > 30',
      solution: 'SELECT title FROM books WHERE price > 40',
      check: { kind: 'result' },
    });
    expect(r.passed).toBe(false);
    expect(r.comparison?.extra.length).toBeGreaterThan(0);
  });

  it('explains errors', () => {
    const r = grade(engine, {
      dataset: 'bookstore',
      learnerSql: 'SELECT titel FROM books',
      solution: 'SELECT title FROM books',
      check: { kind: 'result' },
    });
    expect(r.passed).toBe(false);
    expect(r.errorHelp?.suggestions.join(' ')).toMatch(/title/);
  });

  it('fails when nothing is returned', () => {
    const r = grade(engine, {
      dataset: 'bookstore',
      learnerSql: 'UPDATE books SET stock = stock',
      solution: 'SELECT 1',
      check: { kind: 'result' },
    });
    expect(r.passed).toBe(false);
    expect(r.summary).toMatch(/no result set/);
  });

  it('grades state changes with probes', () => {
    const check = {
      kind: 'state' as const,
      probes: [{ sql: 'SELECT id, stock FROM books ORDER BY id', label: 'stock levels' }],
    };
    const solution = 'UPDATE books SET stock = stock + 10 WHERE stock = 0';
    expect(grade(engine, { dataset: 'bookstore', learnerSql: 'UPDATE books SET stock = 10 + stock WHERE stock < 1', solution, check }).passed).toBe(true);
    const wrong = grade(engine, { dataset: 'bookstore', learnerSql: 'UPDATE books SET stock = 10 WHERE stock < 5', solution, check });
    expect(wrong.passed).toBe(false);
    expect(wrong.summary).toMatch(/stock levels/);
  });

  it('grades DDL by probing constraints', () => {
    const check = {
      kind: 'state' as const,
      probes: [
        { sql: "SELECT name, notnull, pk FROM pragma_table_info('members')", label: 'columns' },
        { sql: "INSERT INTO members(id, email, age) VALUES (1, 'a@x.io', 30)", label: 'valid row accepted' },
        { sql: "INSERT INTO members(id, email, age) VALUES (2, 'a@x.io', 31)", label: 'email unique' },
        { sql: "INSERT INTO members(id, email, age) VALUES (3, 'c@x.io', -1)", label: 'age must be >= 0' },
      ],
    };
    const solution = 'CREATE TABLE members (id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE, age INTEGER CHECK (age >= 0))';
    const good = grade(engine, {
      dataset: 'empty',
      solution,
      check,
      learnerSql: 'create table members(id integer primary key, email text unique not null, age int check(age>=0));',
    });
    expect(good.passed).toBe(true);
    const noCheck = grade(engine, {
      dataset: 'empty',
      solution,
      check,
      learnerSql: 'create table members(id integer primary key, email text not null unique, age int);',
    });
    expect(noCheck.passed).toBe(false);
    expect(noCheck.summary).toMatch(/age must be/);
  });
});

describe('explainError', () => {
  const schema = getSchema;
  it('suggests close table names', () => {
    const s = schema(engine.open('bookstore'));
    expect(explainError('no such table: book', s).suggestions.join(' ')).toMatch(/books/);
  });
  it('maps foreign functions', () => {
    expect(explainError('no such function: NOW').suggestions[0]).toMatch(/datetime\('now'\)/);
  });
  it('flags double-quoted text values', () => {
    const s = schema(engine.open('bookstore'));
    const h = explainError('no such column: Fantasy', s, 'SELECT * FROM categories WHERE name = "Fantasy"');
    expect(h.suggestions.join(' ')).toMatch(/single quotes/);
  });
  it('catches trailing commas', () => {
    const h = explainError('near "FROM": syntax error', undefined, 'SELECT title, FROM books');
    expect(h.suggestions[0]).toMatch(/trailing comma/);
  });
  it('levenshtein works', () => {
    expect(levenshtein('titel', 'title')).toBe(2);
  });
});

describe('state probes compare rejection reasons', () => {
  it('a missing column does not pass for a CHECK constraint', async () => {
    const r = grade(engine, {
      dataset: 'empty',
      solution: 'CREATE TABLE t (id INTEGER PRIMARY KEY, qty INTEGER CHECK (qty > 0))',
      learnerSql: 'CREATE TABLE t (id INTEGER PRIMARY KEY, quantity INTEGER CHECK (quantity > 0))',
      check: { kind: 'state', probes: [{ sql: 'INSERT INTO t (qty) VALUES (-1)', label: 'qty must be positive' }] },
    });
    expect(r.passed).toBe(false);
    expect(r.details.join(' ')).toMatch(/different reason/);
  });

  it('accepts a different constraint that rejects the same row', () => {
    const r = grade(engine, {
      dataset: 'empty',
      solution: 'CREATE TABLE t (id INTEGER PRIMARY KEY, name TEXT NOT NULL)',
      learnerSql: 'CREATE TABLE t (id INTEGER PRIMARY KEY, name TEXT CHECK (name IS NOT NULL))',
      check: { kind: 'state', probes: [{ sql: 'INSERT INTO t (name) VALUES (NULL)', label: 'name required' }] },
    });
    expect(r.passed).toBe(true);
  });
});
