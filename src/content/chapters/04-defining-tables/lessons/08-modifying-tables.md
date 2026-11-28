No schema survives contact with real users unchanged. Marketing wants a newsletter flag on customers, a column name turns out to be misleading, an old column is no longer used. `ALTER TABLE` changes an existing table's structure **without losing its data**.

SQLite's `ALTER TABLE` is deliberately small: it can rename a table, rename a column, add a column and drop a column. Anything else — changing a column's type, adding a constraint to an existing column — is done with a well-known pattern called the **table rebuild**. This lesson covers both.

## The four ALTER TABLE forms

```sql
ALTER TABLE old_name RENAME TO new_name;
ALTER TABLE table_name RENAME COLUMN old_column TO new_column;
ALTER TABLE table_name ADD COLUMN column_definition;
ALTER TABLE table_name DROP COLUMN column_name;
```

Each statement does one thing. To make several changes, run several statements — ideally inside one transaction.

## Renaming tables and columns

Renaming is the safest change, because SQLite updates every reference for you:

```sql run
ALTER TABLE authors RENAME TO writers;
ALTER TABLE writers RENAME COLUMN birth_year TO born_in;

SELECT name, sql
FROM sqlite_schema
WHERE name IN ('writers', 'books');
```

Look at the `books` definition: its foreign key now says `REFERENCES "writers"(id)`. SQLite rewrote it, and it does the same for indexes, triggers and views that mention a renamed table or column. What it cannot rewrite is **your application code** — every query that still says `authors` will now fail with *no such table*. That, not the database, is the hard part of a rename in a real system.

## Adding a column

`ADD COLUMN` appends a column to the end of the table. Existing rows get the column's default — or `NULL` if there is none:

```sql run
ALTER TABLE authors ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1));
ALTER TABLE authors ADD COLUMN website TEXT;

SELECT id, name, is_active, website FROM authors LIMIT 5;
```

All 25 authors are instantly active, and nobody has a website yet. Adding a column is fast even on a huge table, because SQLite does not rewrite the existing rows — it fills in the default when an old row is read.

That trick is also the source of the restrictions. The new column must make sense for rows that already exist, without SQLite touching them:

```sql run expect-error
ALTER TABLE customers ADD COLUMN loyalty_tier TEXT NOT NULL;   -- required, but no default
```

*Cannot add a NOT NULL column with default value NULL*: the 50 existing customers would immediately break the rule. The full list of things `ADD COLUMN` refuses:

| Not allowed | Why | Instead |
|---|---|---|
| `NOT NULL` without a non-NULL `DEFAULT` | Existing rows would violate it | Add a default, or rebuild |
| `PRIMARY KEY` or `UNIQUE` | Would require checking/indexing every row | Add the column, then `CREATE UNIQUE INDEX` |
| `DEFAULT CURRENT_TIMESTAMP` or another non-constant default (when the table has rows) | Old rows would need a value computed now | Add it with a constant default, or rebuild |
| A `REFERENCES` column with a non-NULL default (foreign keys on) | Old rows would point at a row that may not exist | Use a `NULL` default |
| A `CHECK` the default value fails | Old rows would violate it | Choose a default that passes |

```exercise
c4-add-and-rename
```

## Dropping a column

`DROP COLUMN` removes a column and its data, and **does** rewrite the table to reclaim the space:

```sql run expect-error
ALTER TABLE books DROP COLUMN pages;        -- fine: nothing depends on pages
ALTER TABLE publishers DROP COLUMN name;    -- rejected: name is UNIQUE
```

The first statement works; the second fails with *cannot drop UNIQUE column: "name"*. SQLite refuses to drop a column when doing so would break something else in the schema. A column cannot be dropped if it:

- is part of the `PRIMARY KEY` or has a `UNIQUE` constraint,
- is used by an index, a view, a trigger, a generated column,
- appears in a table-level `CHECK` or a table-level `FOREIGN KEY` clause.

For those cases, remove the dependency first (`DROP INDEX`, `DROP VIEW`) or rebuild the table.

> [!WARNING]
> `DROP COLUMN` cannot be undone except by restoring a backup (or rolling back an open transaction). Before dropping, search your application code for the column name — and consider leaving an unused column in place for a release or two, so that code still reading it doesn't break the moment the change ships.

## The rebuild pattern

What about changing a column's type, adding a `CHECK` or `NOT NULL` to an existing column, or turning a plain column into a primary key? `ALTER TABLE` can't. Instead, you build a new table with the definition you want, copy the data across, drop the old table and give the new one its name — all inside a transaction, so the change is all-or-nothing:

```sql run db=empty
-- An old table: prices stored as text, no rules at all
CREATE TABLE gift_items (id INTEGER PRIMARY KEY, name TEXT, price TEXT);
INSERT INTO gift_items (name, price) VALUES
  ('Tote bag', '12.50'), ('Bookmark set', '4.00'), ('Reading lamp', '24.99');

BEGIN;

-- 1. Create the table you wish you had
CREATE TABLE gift_items_new (
  id          INTEGER PRIMARY KEY,
  name        TEXT    NOT NULL,
  price_cents INTEGER NOT NULL CHECK (price_cents > 0)
);

-- 2. Copy the data, converting as you go (keep the ids!)
INSERT INTO gift_items_new (id, name, price_cents)
SELECT id, name, CAST(ROUND(price * 100) AS INTEGER)
FROM gift_items;

-- 3. Swap the tables
DROP TABLE gift_items;
ALTER TABLE gift_items_new RENAME TO gift_items;

COMMIT;

SELECT id, name, price_cents, typeof(price_cents) AS stored_as FROM gift_items;
```

The data survived, converted to integer cents, and the new rules apply from now on. The `INSERT ... SELECT` is also where a rebuild **fails safely**: if any old row broke a new constraint (an empty name, a zero price), the copy would fail and the whole transaction could be rolled back, leaving the old table untouched.

Some details matter on real databases:

- **Copy the ids explicitly**, so that other tables' foreign keys still point at the right rows.
- **Recreate indexes, triggers and views** on the table afterwards; dropping the old table drops its indexes and triggers with it.
- **If other tables reference this one**, dropping it is blocked by their foreign keys. SQLite's documented procedure is to run `PRAGMA foreign_keys = OFF;` *before* `BEGIN` (the setting can't change inside a transaction), do the rebuild, check for broken references with `PRAGMA foreign_key_check;`, commit, and switch foreign keys back on.

```exercise
c4-rebuild-table
```

> [!DIALECT]
> **PostgreSQL**, **MySQL**, **SQL Server** and **Oracle** can change columns in place: `ALTER TABLE books ALTER COLUMN price TYPE NUMERIC(10,2)` (PostgreSQL), `ALTER TABLE books MODIFY COLUMN price DECIMAL(10,2)` (MySQL), `ALTER TABLE books ALTER COLUMN price DECIMAL(10,2)` (SQL Server). They also add constraints later with `ALTER TABLE ... ADD CONSTRAINT name CHECK (...)`, which checks the existing rows first. PostgreSQL runs DDL inside transactions like SQLite does; **MySQL** and **Oracle** commit automatically before and after each DDL statement, so a failed migration there can leave you halfway.

> [!KEY]
> - SQLite's `ALTER TABLE` can `RENAME TO`, `RENAME COLUMN`, `ADD COLUMN` and `DROP COLUMN` — and keeps references in the schema up to date when renaming.
> - `ADD COLUMN` must work for existing rows: no `PRIMARY KEY`/`UNIQUE`, and `NOT NULL` needs a non-NULL default.
> - `DROP COLUMN` refuses columns that are keys, unique, indexed or used elsewhere in the schema.
> - For anything else, rebuild: create the new table, `INSERT ... SELECT` the data (keeping ids), drop the old, rename the new — in one transaction.
> - Renames and drops break application code that uses the old names; plan them as carefully as the SQL.
