import type { Exercise } from '../../types';

export const exercises: Exercise[] = [
  {
    id: 'c1-peek-publishers',
    title: 'Peek at the publishers',
    prompt: 'Return the `name` and `country` of **every** publisher (in that column order).',
    dataset: 'bookstore',
    solution: 'SELECT name, country FROM publishers;',
    check: { kind: 'result' },
    hints: [
      'You need two columns from one table, and no filtering at all.',
      'List the columns after SELECT, separated by a comma, then name the table after FROM.',
      'SELECT name, ___ FROM ___;',
    ],
    explanation:
      'Listing columns explicitly instead of `SELECT *` returns only what you need — less data to send, and your query keeps working if someone adds a column to the table later.',
    difficulty: 'easy',
    wrongAnswers: ['SELECT * FROM publishers;', 'SELECT name FROM publishers;', 'SELECT name, country FROM authors;'],
  },
  {
    id: 'c1-two-columns',
    title: 'Authors and birth years',
    prompt: 'Show each author\'s `name` followed by their `birth_year`, for all authors.',
    dataset: 'bookstore',
    solution: 'SELECT name, birth_year FROM authors;',
    check: { kind: 'result' },
    hints: [
      'The data lives in the `authors` table.',
      'Column order in the output follows the order you list them after SELECT.',
      'SELECT ___, birth_year FROM authors;',
    ],
    explanation:
      'One author (Ruth Abernathy) has no birth year recorded, so you see `NULL` there. NULL means "unknown" — you will learn how to filter and replace it in the next chapter.',
    difficulty: 'easy',
    wrongAnswers: ['SELECT birth_year, name FROM authors;', 'SELECT name FROM authors;', 'SELECT name, country FROM authors;'],
  },
  {
    id: 'c1-first-table',
    title: 'Build a reading list',
    prompt: `Starting from an empty database:

1. Create a table called \`reading_list\` with three columns: \`id\` (an \`INTEGER PRIMARY KEY\`), \`title\` (\`TEXT\`, required — \`NOT NULL\`) and \`author\` (\`TEXT\`, optional).
2. Insert two rows:
   - *The Ember Crown* by Freya Nilsen
   - *Indexes Explained* by Priya Raman

Let SQLite assign the ids.`,
    dataset: 'empty',
    solution: `CREATE TABLE reading_list (
  id     INTEGER PRIMARY KEY,
  title  TEXT NOT NULL,
  author TEXT
);
INSERT INTO reading_list (title, author) VALUES
  ('The Ember Crown', 'Freya Nilsen'),
  ('Indexes Explained', 'Priya Raman');`,
    check: {
      kind: 'state',
      probes: [
        { sql: "SELECT name, \"notnull\", pk FROM pragma_table_info('reading_list') ORDER BY cid", label: 'reading_list has columns id (primary key), title (NOT NULL), author' },
        { sql: 'SELECT title, author FROM reading_list ORDER BY title', label: 'the two books are in the table' },
        { sql: "INSERT INTO reading_list (author) VALUES ('Nobody')", label: 'title is required (NOT NULL)' },
      ],
    },
    hints: [
      'Two statements: a CREATE TABLE to define the structure, then an INSERT to add the rows. Separate them with a semicolon.',
      'Copy the shape of the `wishlist` example above: `CREATE TABLE name (col TYPE constraints, ...)`. For the insert, list the columns you are filling: `INSERT INTO reading_list (title, author) VALUES (...), (...);`',
      `CREATE TABLE reading_list (id INTEGER PRIMARY KEY, title TEXT NOT NULL, author TEXT);
INSERT INTO reading_list (title, author) VALUES ('The Ember Crown', '___'), ('___', 'Priya Raman');`,
    ],
    explanation:
      'You just used DDL (`CREATE TABLE`) and DML (`INSERT`) together. Because `id` is an `INTEGER PRIMARY KEY`, SQLite fills it in automatically when you leave it out. The `NOT NULL` constraint means the database itself refuses a book without a title — rules enforced by the database protect you from every buggy program that writes to it.',
    difficulty: 'medium',
    wrongAnswers: [
      "CREATE TABLE reading_list (id INTEGER PRIMARY KEY, title TEXT, author TEXT); INSERT INTO reading_list (title, author) VALUES ('The Ember Crown', 'Freya Nilsen'), ('Indexes Explained', 'Priya Raman');",
      "CREATE TABLE reading_list (id INTEGER PRIMARY KEY, title TEXT NOT NULL, author TEXT); INSERT INTO reading_list (title, author) VALUES ('The Ember Crown', 'Freya Nilsen');",
      "CREATE TABLE readinglist (id INTEGER PRIMARY KEY, title TEXT NOT NULL, author TEXT); INSERT INTO readinglist (title, author) VALUES ('The Ember Crown', 'Freya Nilsen'), ('Indexes Explained', 'Priya Raman');",
    ],
  },
  {
    id: 'c1-explore-categories',
    title: 'Who are our customers?',
    prompt: 'Show the `first_name`, `last_name` and `country` of every customer, in that column order.',
    dataset: 'bookstore',
    solution: 'SELECT first_name, last_name, country FROM customers;',
    check: { kind: 'result' },
    hints: [
      'Check the Schema panel: which table holds customers, and what are its columns called?',
      'Three column names after SELECT, comma-separated.',
      'SELECT first_name, ___, ___ FROM customers;',
    ],
    explanation: 'You can list as many columns as you like, in any order. The result has one row per customer — 50 in total.',
    difficulty: 'easy',
    wrongAnswers: ['SELECT first_name, last_name, city FROM customers;', 'SELECT last_name, first_name, country FROM customers;', 'SELECT * FROM customers;'],
  },
];
