import type { QuizQuestion } from '../../types';

export const quiz: QuizQuestion[] = [
  {
    id: 'q1',
    prompt:
      "In an ordinary (non-STRICT) SQLite table, what is stored by the INSERT below?\n\n```sql\nCREATE TABLE contacts (name TEXT, postal_code STRING);\nINSERT INTO contacts VALUES ('Ana', '02134');\n\nSELECT postal_code, typeof(postal_code) FROM contacts;\n```",
    options: [
      "`'02134'` and `text`, because STRING is a text type",
      '`2134` and `integer`, because STRING gets NUMERIC affinity',
      'Nothing: the INSERT fails because STRING is not a valid type',
      "`'02134'` and `blob`, because unknown types store values as given",
    ],
    answer: 1,
    explanation:
      "SQLite derives affinity from substrings of the declared type: INT → INTEGER; CHAR, CLOB or TEXT → TEXT; BLOB or nothing → BLOB; REAL, FLOA or DOUB → REAL; anything else → NUMERIC. `STRING` contains none of the magic substrings, so it is NUMERIC, and `'02134'` is converted to the integer 2134 — the leading zero is lost. Declare digit-strings as `TEXT`.",
  },
  {
    id: 'q2',
    prompt:
      "Given this table, what happens?\n\n```sql\nCREATE TABLE products (\n  id    INTEGER PRIMARY KEY,\n  price REAL CHECK (price > 0)\n);\nINSERT INTO products (price) VALUES (NULL);\n```",
    options: [
      'The INSERT fails: NULL is not greater than 0',
      'The INSERT succeeds and stores a NULL price',
      'The INSERT succeeds and stores a price of 0',
      'The CREATE TABLE fails: a CHECK column must also be NOT NULL',
    ],
    answer: 1,
    explanation:
      'A CHECK only rejects a row when its expression is **false**. `NULL > 0` is NULL (unknown), and unknown passes. If a value is required, add `NOT NULL` alongside the CHECK: NOT NULL demands a value, CHECK constrains the values that are present.',
  },
  {
    id: 'q3',
    prompt:
      "What does the final SELECT return?\n\n```sql\nCREATE TABLE tags (id INT PRIMARY KEY, name TEXT);\nINSERT INTO tags (name) VALUES ('poetry');\nSELECT id FROM tags;\n```",
    options: ['`1`', '`0`', '`NULL`', 'An error: id is required'],
    answer: 2,
    explanation:
      'Only a column declared exactly `INTEGER PRIMARY KEY` becomes an alias for the rowid and gets generated values. `INT PRIMARY KEY` is an ordinary column with a uniqueness rule — and since non-integer primary keys accept NULL in ordinary SQLite tables, the row is stored with `id = NULL`.',
  },
  {
    id: 'q4',
    prompt: 'Why is storing prices as `REAL` a bad idea, and what is the usual SQLite alternative?',
    options: [
      'REAL columns cannot hold values above 1,000,000; use TEXT instead',
      'Floating point cannot represent most decimal fractions exactly, so sums drift (`0.1 + 0.2 = 0.3` is false); store integer cents instead',
      'REAL is slower than INTEGER; store prices as TEXT and convert when needed',
      'There is no problem: SQLite stores REAL values as exact decimals, like DECIMAL',
    ],
    answer: 1,
    explanation:
      'REAL is binary floating point: 0.1 is stored as a value very slightly off, and `0.1 + 0.2` gives 0.30000000000000004. Integer cents (1899 for 18.99) keep all arithmetic exact; you divide by 100.0 only for display. Other databases offer an exact `DECIMAL` type, but in SQLite `DECIMAL(10,2)` is just NUMERIC affinity with no exactness.',
  },
  {
    id: 'q5',
    prompt: "Which of these changes can SQLite's `ALTER TABLE` make directly, without rebuilding the table? *(Select all that apply.)*",
    options: [
      'Rename a column',
      'Add a column with a constant default, such as `DEFAULT 0`',
      'Change a column type from TEXT to REAL',
      'Add a CHECK constraint to an existing column',
    ],
    answer: [0, 1],
    explanation:
      "SQLite's ALTER TABLE supports RENAME TO, RENAME COLUMN, ADD COLUMN and DROP COLUMN. Changing a type or adding a constraint to an existing column needs the rebuild pattern: create a new table, `INSERT ... SELECT` the data, drop the old table and rename the new one, inside a transaction. PostgreSQL, MySQL and SQL Server can do both in place.",
  },
  {
    id: 'q6',
    prompt:
      "`books` has `id INTEGER PRIMARY KEY`, `title TEXT NOT NULL` and `price REAL CHECK (price >= 0)`. After\n\n```sql\nCREATE TABLE books_copy AS SELECT * FROM books;\n```\n\nwhat does `books_copy` have?",
    options: [
      'The same columns and rows, plus the primary key, NOT NULL and CHECK constraints',
      'The same columns and rows, but no primary key and no NOT NULL or CHECK constraints',
      'The same columns and constraints, but no rows',
      'Only the primary key column and its values',
    ],
    answer: 1,
    explanation:
      '`CREATE TABLE ... AS SELECT` copies column names, an approximate type per column, and the data — nothing else. `books_copy.id` becomes a plain `INT` column, so new rows get no generated id, and nothing stops NULL titles or negative prices. To copy a table with its rules, write the CREATE TABLE yourself and use `INSERT INTO ... SELECT`.',
  },
  {
    id: 'q7',
    prompt:
      "A table has `d TEXT CHECK (date(d) = d)`. Which of these INSERTs succeeds even though the value is not a valid date?\n\n```sql\nINSERT INTO t (d) VALUES ('2024-02-30');  -- A\nINSERT INTO t (d) VALUES ('soon');        -- B\n```",
    options: [
      'Neither — the CHECK rejects both',
      'Only A, because date() accepts any day number',
      'Only B, because `date(\'soon\')` is NULL and a CHECK that evaluates to NULL passes',
      'Both — date() can only validate the format, not the value',
    ],
    answer: 2,
    explanation:
      "`date('2024-02-30')` normalises to `'2024-03-01'`, which is not equal to the input, so A is rejected. `date('soon')` is NULL, and `NULL = 'soon'` is NULL — which a CHECK treats as a pass. Writing `date(d) IS d` fixes it: `IS` compares NULL as a value, so `NULL IS 'soon'` is false and B is rejected too.",
  },
  {
    id: 'q8',
    prompt: 'Order dates are stored as text, and `ORDER BY order_date` must give chronological order. Which format makes plain text sorting correct?',
    options: ["`'31/12/2024'` (DD/MM/YYYY)", "`'12/31/2024'` (MM/DD/YYYY)", "`'2024-12-31'` (YYYY-MM-DD)", "`'Dec 31, 2024'`"],
    answer: 2,
    explanation:
      "Text is compared character by character from the left, so the most significant unit must come first and every part must be zero-padded. ISO-8601 `YYYY-MM-DD` does exactly that, which is why alphabetical and chronological order agree. With MM/DD/YYYY, `'01/15/2025'` sorts before `'12/01/2024'`, putting January 2025 ahead of December 2024.",
  },
];
