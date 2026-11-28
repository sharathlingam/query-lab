Every table you have queried so far was designed by someone. That design is a **contract**: it says which facts a row holds, what kind of value each fact is, which facts are required and which combinations are allowed. Programs come and go, but the table definition keeps protecting the data from every one of them. In this chapter you write those contracts yourself.

The statement that creates a table belongs to DDL (Data Definition Language). It does not touch rows; it defines the container the rows will live in.

## The shape of CREATE TABLE

```sql
CREATE TABLE table_name (
  column_name  TYPE  [column constraints],
  column_name  TYPE  [column constraints],
  ...
  [table constraints]
);
```

Each column gets a name, a declared type and optional **constraints** — rules such as `NOT NULL`, `UNIQUE`, `DEFAULT`, `CHECK` and `PRIMARY KEY`. Rules that involve several columns at once (for example "the end date is not before the start date") go at the end as **table constraints**. Types and constraints each get their own lessons in this chapter; here we focus on the statement itself.

## Your first table

The store wants to track the book clubs that meet in its shops:

```sql run db=empty
CREATE TABLE book_clubs (
  id          INTEGER PRIMARY KEY,
  name        TEXT NOT NULL,
  city        TEXT NOT NULL,
  meeting_day TEXT,
  max_members INTEGER DEFAULT 20
);

INSERT INTO book_clubs (name, city, meeting_day)
VALUES ('Mystery Mondays', 'Leeds', 'Monday');

SELECT * FROM book_clubs;
```

Read the definition column by column: `id` identifies each club and is generated automatically; `name` and `city` are required; `meeting_day` may be unknown; `max_members` falls back to 20 when not given. Every one of those decisions shows up in the row you inserted.

> [!TIP]
> A playground keeps its database between runs, so running a `CREATE TABLE` a second time fails with *table book_clubs already exists*. Press **Reset** to start over — or put `DROP TABLE IF EXISTS book_clubs;` at the top while you experiment, so the script can be re-run as often as you like. (`DROP` is covered at the end of this chapter.)

## Naming conventions

SQL does not care what you call things, but the people who read your schema do. Common conventions, and the ones this course follows:

- **snake_case, lower case**: `published_date`, not `PublishedDate` or `published date`. Many databases fold or preserve case differently, and lower-case names never need quoting.
- **Plural table names, singular column names**: a table is a collection of rows (`books`, `customers`), while a column describes one property of one row (`title`, `price`). Plenty of teams prefer singular table names (`book`) — that is fine too. What matters is picking one style and using it everywhere, so nobody has to guess whether it is `order_item` or `order_items`.
- **Foreign keys named after what they point at**: `author_id` points at `authors.id`.
- **Suffixes that hint at meaning**: `_at` for timestamps (`created_at`), `_on` or `_date` for dates, `is_` / `has_` for yes/no flags (`is_active`).
- **Avoid reserved words** such as `order`, `group` or `user` as names. They are legal only inside double quotes, and every query that forgets the quotes breaks.

## Look at what you built

A database describes itself. Two tools are worth knowing. `pragma_table_info('table')` returns one row per column, and the **`sqlite_schema`** table lists every table, index and view together with the exact SQL that created it:

```sql run
SELECT cid, name, type, "notnull", dflt_value, pk
FROM pragma_table_info('books');
```

`notnull` is 1 for required columns, `dflt_value` shows the default and `pk` marks primary-key columns. Change `'books'` to `'customers'` or `'orders'` and run it again. Now the full catalogue:

```sql run
SELECT type, name, sql
FROM sqlite_schema
WHERE type = 'table';
```

The `sql` column holds each table's original `CREATE TABLE` statement, which is the fastest way to see its constraints. The **Schema** panel on every playground is built from exactly this information.

```exercise
c4-create-shelves
```

## IF NOT EXISTS

Setup scripts often run more than once — on every deploy, or every time an app starts. `CREATE TABLE IF NOT EXISTS` skips the statement instead of failing when the table is already there:

```sql run db=empty
CREATE TABLE IF NOT EXISTS book_clubs (
  id   INTEGER PRIMARY KEY,
  name TEXT NOT NULL
);

-- Runs without error... and without doing anything.
CREATE TABLE IF NOT EXISTS book_clubs (
  id   INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  city TEXT
);

SELECT name FROM pragma_table_info('book_clubs');
```

Only `id` and `name` exist. `IF NOT EXISTS` checks the table's **name** only; it never compares definitions or adds missing columns.

> [!WARNING]
> `CREATE TABLE IF NOT EXISTS` is not a way to update a table's design. If the table exists with an older definition, your new definition is silently ignored. Changing an existing table is a job for `ALTER TABLE`, covered later in this chapter.

## Creating a table from a query

`CREATE TABLE ... AS SELECT` (often shortened to CTAS) creates a table and fills it with the rows of a query, in one statement. It is handy for snapshots, reports and quick experiments:

```sql run
CREATE TABLE tech_books AS
SELECT id, title, price, stock
FROM books
WHERE category_id IN (12, 13, 14, 15);

SELECT name, type, "notnull", pk
FROM pragma_table_info('tech_books');
```

The new table has the right column names and the data (run `SELECT * FROM tech_books;` to see the 20 rows), but look closely at the definition: `id` is now a plain `INT` with `pk = 0`, and nothing is `NOT NULL`. CTAS copies **names and data**, plus a rough type derived from each expression. It does **not** copy primary keys, `NOT NULL`, `UNIQUE`, `CHECK`, `DEFAULT` or foreign keys.

> [!WARNING]
> Because `id` is no longer an `INTEGER PRIMARY KEY`, inserting into `tech_books` without an id stores `NULL`, and duplicate ids are accepted. If the copy needs to be a real, constrained table, write the `CREATE TABLE` yourself and fill it with `INSERT INTO ... SELECT`.

```exercise
c4-snapshot-table
```

> [!DIALECT]
> **PostgreSQL** and **MySQL** support `CREATE TABLE ... AS SELECT` and `IF NOT EXISTS` too. **SQL Server** has no CTAS; it uses `SELECT ... INTO new_table FROM ...`, and checks for existence with `IF OBJECT_ID('t') IS NULL` (or `DROP TABLE IF EXISTS`). Instead of `pragma_table_info` and `sqlite_schema`, the server databases describe themselves through `information_schema.columns` and `information_schema.tables`, plus their own catalogues (`pg_catalog`, `sys.tables`).

> [!KEY]
> - `CREATE TABLE name (col TYPE constraints, ..., table constraints);` defines a table's columns and rules.
> - Use consistent names: snake_case, one convention for plural or singular tables, `<thing>_id` for foreign keys.
> - Inspect tables with `pragma_table_info('t')` and `SELECT sql FROM sqlite_schema`.
> - `IF NOT EXISTS` only checks the name — it never updates an existing definition.
> - `CREATE TABLE ... AS SELECT` copies names and data but no constraints or primary key.
