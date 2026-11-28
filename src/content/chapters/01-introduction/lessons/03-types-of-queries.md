SQL statements fall into a handful of families. Knowing which family a statement belongs to tells you what it can affect — and how careful you need to be before running it.

| Family | Stands for | Purpose | Main statements |
|---|---|---|---|
| **DQL** | Data Query Language | Read data | `SELECT` |
| **DML** | Data Manipulation Language | Change rows | `INSERT`, `UPDATE`, `DELETE` |
| **DDL** | Data Definition Language | Change structure | `CREATE`, `ALTER`, `DROP` |
| **TCL** | Transaction Control Language | Group changes atomically | `BEGIN`, `COMMIT`, `ROLLBACK` |
| **DCL** | Data Control Language | Permissions | `GRANT`, `REVOKE` |

You'll spend most of your time in the first two. Let's see each family in action on an **empty** database, building a tiny table from scratch. Run the blocks below in order — each one has its own database, so every block includes what it needs.

## DDL: defining structure

DDL creates and changes the *containers* for data: tables, indexes, views. It doesn't touch individual rows.

```sql run db=empty
CREATE TABLE wishlist (
  id    INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  price REAL
);

-- Show the new table's columns:
SELECT name, type, "notnull", pk FROM pragma_table_info('wishlist');
```

The `CREATE TABLE` statement declares three columns, each with a type. `PRIMARY KEY` makes `id` the unique identifier, and `NOT NULL` makes `title` mandatory. The last line asks SQLite to describe the table it just made. Open the **Schema** panel on the playground to see it too.

## DML: changing rows

DML works on the rows inside tables. `INSERT` adds rows, `UPDATE` changes them, `DELETE` removes them.

```sql run db=empty
CREATE TABLE wishlist (id INTEGER PRIMARY KEY, title TEXT NOT NULL, price REAL);

INSERT INTO wishlist (title, price) VALUES
  ('Orbit of Glass', 14.99),
  ('Rust Planet', 18.99),
  ('Neon Tide', 12.99);

UPDATE wishlist SET price = 9.99 WHERE title = 'Neon Tide';

DELETE FROM wishlist WHERE title = 'Rust Planet';

SELECT * FROM wishlist;
```

Above the result table you'll see a summary of each statement: how many rows were inserted, updated or deleted. Notice we never gave an `id` — SQLite filled it in automatically because it's an `INTEGER PRIMARY KEY`.

> [!WARNING]
> `UPDATE` and `DELETE` without a `WHERE` clause affect **every row in the table**. `DELETE FROM wishlist;` empties it. Always write the `WHERE` first, and when in doubt, run the equivalent `SELECT ... WHERE ...` to preview which rows you're about to change.

## DQL: asking questions

`SELECT` reads data and never changes it, which makes it safe to experiment with. It's by far the richest statement in SQL — most of this course is about it.

```sql run
SELECT title, price
FROM books
WHERE category_id = 13
ORDER BY price DESC;
```

## TCL: all or nothing

Sometimes several changes must succeed or fail *together*. Moving stock between warehouses is two updates; doing only one of them would corrupt your numbers. A **transaction** groups statements: `COMMIT` keeps all of them, `ROLLBACK` undoes all of them.

```sql run db=empty
CREATE TABLE accounts (name TEXT PRIMARY KEY, balance INTEGER);
INSERT INTO accounts VALUES ('alice', 100), ('bob', 50);

BEGIN;
UPDATE accounts SET balance = balance - 30 WHERE name = 'alice';
UPDATE accounts SET balance = balance + 30 WHERE name = 'bob';
ROLLBACK;  -- change your mind: try COMMIT instead and run again (after Reset)

SELECT * FROM accounts;
```

With `ROLLBACK`, both balances are unchanged. Swap it for `COMMIT`, press **Reset**, and run again to see the transfer stick. You'll go deep on transactions in the final chapter.

## DCL: who may do what

`GRANT` and `REVOKE` control permissions in server databases:

```sql
GRANT SELECT ON books TO analyst;
REVOKE DELETE ON orders FROM intern;
```

SQLite has no users or permissions — it's a file, protected by the operating system — so DCL isn't available here. In PostgreSQL, MySQL and SQL Server it's an everyday tool for keeping production data safe.

```exercise
c1-first-table
```

## How risky is each family?

A practical way to remember the families is by the damage a mistake can do:

- **DQL** — none. A bad SELECT returns wrong numbers, but the data is untouched.
- **DML** — can destroy rows. Use `WHERE` carefully, and transactions for multi-step changes.
- **DDL** — can destroy entire tables (`DROP TABLE`). Production teams review these changes before running them.
- **TCL / DCL** — safety tools. Use them to *reduce* risk.

> [!KEY]
> - **DQL** (`SELECT`) reads; **DML** (`INSERT`/`UPDATE`/`DELETE`) changes rows; **DDL** (`CREATE`/`ALTER`/`DROP`) changes structure.
> - **TCL** (`BEGIN`/`COMMIT`/`ROLLBACK`) makes a group of changes all-or-nothing.
> - **DCL** (`GRANT`/`REVOKE`) manages permissions in server databases (not SQLite).
> - `UPDATE`/`DELETE` without `WHERE` hits every row — preview with `SELECT` first.
