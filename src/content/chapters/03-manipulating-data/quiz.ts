import type { QuizQuestion } from '../../types';

export const quiz: QuizQuestion[] = [
  {
    id: 'q1',
    prompt: 'A colleague wants to change one customer\'s city and runs:\n\n```sql\nUPDATE customers SET city = \'Leeds\';\n```\n\nWhat happens?',
    options: [
      'SQLite refuses to run an UPDATE without a WHERE clause',
      'Only the first row in the table is updated',
      'Every customer\'s city becomes Leeds',
      'SQLite asks for confirmation because many rows are affected',
    ],
    answer: 2,
    explanation:
      'Without WHERE, UPDATE applies to every row — there is no "first row" rule and no confirmation prompt. That is why you write the WHERE clause first, preview it with a SELECT, and rehearse risky changes inside `BEGIN` … `ROLLBACK`.',
  },
  {
    id: 'q2',
    prompt:
      'The table `b` has a column `stock INTEGER CHECK (stock >= 0)` and three rows with stock **1**, **3** and **10**. What is the result of:\n\n```sql\nUPDATE b SET stock = stock - 2;\n```',
    options: [
      'Stocks become 1, 1 and 8: rows that would break the rule are skipped',
      'The statement fails with a CHECK error and all three stocks stay 1, 3 and 10',
      'Stocks become -1, 1 and 8, because CHECK only runs on INSERT',
      'Stocks become 0, 1 and 8: values are clamped to the CHECK limit',
    ],
    answer: 1,
    explanation:
      'A statement is all-or-nothing. As soon as one row would violate the CHECK (1 − 2 = −1), the whole UPDATE fails and the rows already processed are restored. CHECK constraints apply to UPDATE as well as INSERT, and SQL never clamps values for you. (Skipping only the bad rows is what the explicit `UPDATE OR IGNORE` would do.)',
  },
  {
    id: 'q3',
    prompt:
      'The table `members(id INTEGER PRIMARY KEY, email TEXT UNIQUE, name TEXT, phone TEXT)` contains one row: `(1, \'ana@example.com\', \'Ana\', \'555-0101\')`. What does it contain after this statement?\n\n```sql\nINSERT OR REPLACE INTO members (email, name)\nVALUES (\'ana@example.com\', \'Ana B.\');\n```',
    options: [
      "`(1, 'ana@example.com', 'Ana B.', '555-0101')`",
      "`(2, 'ana@example.com', 'Ana B.', NULL)`",
      "Two rows: the original and `(2, 'ana@example.com', 'Ana B.', NULL)`",
      'Still only the original row: the statement fails with a UNIQUE error',
    ],
    answer: 1,
    explanation:
      'OR REPLACE resolves the conflict by **deleting** the existing row and inserting a new one. The new row gets a new id, and every column you did not supply (`phone`) falls back to its default — NULL here. Keeping the id and phone while changing the name is what an upsert (`ON CONFLICT (email) DO UPDATE SET name = excluded.name`) does.',
  },
  {
    id: 'q4',
    prompt:
      'In this upsert, what does `excluded.quantity` refer to?\n\n```sql\nINSERT INTO stock_levels (isbn, quantity) VALUES (\'978-0002\', 10)\nON CONFLICT (isbn) DO UPDATE SET quantity = quantity + excluded.quantity;\n```',
    options: [
      'The quantity already stored in the table for that ISBN',
      'The quantity from the row you tried to insert (10)',
      'The quantity of a row that was deleted to resolve the conflict',
      'A column called `excluded` that must exist in the table',
    ],
    answer: 1,
    explanation:
      '`excluded` is a special name for the proposed row that hit the conflict, so `excluded.quantity` is 10. The bare `quantity` refers to the value already in the table. Nothing is deleted in an upsert — the existing row is updated in place.',
  },
  {
    id: 'q5',
    prompt:
      'With foreign keys enforced, what is wrong with this script for removing order 42?\n\n```sql\nDELETE FROM orders WHERE id = 42;\nDELETE FROM order_items WHERE order_id = 42;\n```',
    options: [
      'Nothing — both statements run and order 42 is gone',
      'The first statement fails because order 42 still has items pointing at it; the items must be deleted first',
      'The second statement deletes the items of every order, not just 42',
      'DELETE needs a RETURNING clause when other tables are involved',
    ],
    answer: 1,
    explanation:
      '`order_items.order_id` references `orders.id`, so deleting the parent while children still point at it raises *FOREIGN KEY constraint failed*. Delete children first, then the parent — ideally both inside one transaction. The second statement is fine as written: its WHERE limits it to order 42.',
  },
  {
    id: 'q6',
    prompt: 'A team "deletes" customers by setting a `deleted_at` timestamp instead of running DELETE. Which statements are true? *(Select all that apply.)*',
    options: [
      'A mistaken delete can be undone by setting `deleted_at` back to NULL',
      'Queries that should only show active customers must filter with `WHERE deleted_at IS NULL`',
      'A soft-deleted customer\'s email no longer counts for the UNIQUE constraint',
      'Soft deleting a row frees its storage space immediately',
    ],
    answer: [0, 1],
    explanation:
      'The row is still there, which is the whole point: it can be restored, and old orders still reference a real customer. The same fact causes the costs — every query must filter out deleted rows, the email still occupies its UNIQUE slot, and no space is freed until a real DELETE runs.',
  },
  {
    id: 'q7',
    prompt: 'You need to empty the table `staging_orders` but keep it, with its columns and constraints, for tomorrow\'s import. Which statement does that in SQLite?',
    options: ['`DROP TABLE staging_orders;`', '`DELETE FROM staging_orders;`', '`TRUNCATE TABLE staging_orders;`', '`DELETE * FROM staging_orders;`'],
    answer: 1,
    explanation:
      '`DELETE FROM t` without WHERE removes every row and leaves the table in place. `DROP TABLE` removes the table definition too. `TRUNCATE TABLE` exists in PostgreSQL, MySQL and SQL Server but is a syntax error in SQLite, and `DELETE *` is not valid SQL in any of them — DELETE always removes whole rows.',
  },
  {
    id: 'q8',
    prompt: 'You insert a new publisher and need its generated `id` for the next statement. Which approach gives you the right id?',
    options: [
      "`INSERT INTO publishers (name, country) VALUES ('Quayside', 'UK') RETURNING id;`",
      "`INSERT INTO publishers (name, country) VALUES ('Quayside', 'UK');` then `SELECT max(id) + 1 FROM publishers;`",
      "`INSERT INTO publishers (id, name, country) VALUES (NULL, 'Quayside', 'UK') WHERE id IS NULL;`",
      "`SELECT id FROM (INSERT INTO publishers (name, country) VALUES ('Quayside', 'UK'));`",
    ],
    answer: 0,
    explanation:
      '`RETURNING id` hands back the row as stored, generated id included, in the same statement. `max(id) + 1` *after* the insert is one too high (the new row already is the max), and even `max(id)` can pick up someone else\'s row on a busy system. The other two are not valid SQL.',
  },
];
