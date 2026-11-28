Tables have a life cycle. Staging tables are filled and emptied every night, experiments end, features are retired. This lesson covers the two ways to get rid of data in bulk — removing a table entirely, or keeping the table and removing its rows — and what each one does to foreign keys, ids and disk space.

| Goal | SQLite | Other databases |
|---|---|---|
| Remove the table, its rows, indexes and triggers | `DROP TABLE t` | `DROP TABLE t` |
| Keep the table, remove all rows | `DELETE FROM t` | `TRUNCATE TABLE t` (or `DELETE FROM t`) |
| Keep the table, remove some rows | `DELETE FROM t WHERE ...` | same |

## DROP TABLE

`DROP TABLE` removes a table completely: definition, rows, indexes and triggers. Afterwards it is as if the table had never existed:

```sql run
DROP TABLE reviews;
DROP TABLE IF EXISTS reviews;   -- already gone: no error, nothing happens

SELECT name FROM sqlite_schema WHERE type = 'table';
```

`reviews` is no longer in the catalogue. The second statement shows `IF EXISTS`: without it, dropping a table that doesn't exist is an error (*no such table: reviews*). Setup and teardown scripts use `DROP TABLE IF EXISTS` so they can run on a fresh database or an old one alike.

> [!WARNING]
> `DROP TABLE` asks no questions. Outside a transaction, the only way back is a backup. Production teams review every DDL change before it runs — and in SQLite, which runs DDL inside transactions, you can rehearse: `BEGIN; DROP TABLE reviews; ... ROLLBACK;` brings the table back.

### Foreign keys decide the order

You cannot drop a table whose rows are still referenced by another table. With foreign keys enabled, `DROP TABLE` first deletes all the rows — and that delete must obey the foreign keys like any other:

```sql run expect-error
DROP TABLE authors;
```

*FOREIGN KEY constraint failed*: sixty books still point at authors. Dropping in **dependency order** works — children before parents, just as with `DELETE`. To remove `orders` and `order_items`, drop `order_items` first.

There is a subtler trap the other way round. If the child table happens to be **empty**, dropping the parent succeeds — but the child's definition still says `REFERENCES parent(id)`. From then on, every insert into the child fails with *no such table: main.parent*, even when the foreign-key column is NULL. Drop or rebuild the child table too, or don't drop the parent.

Views are not protected either: a view that selects from a dropped table stays in the schema, and fails with *no such table* the next time someone queries it. Before dropping a table, search `sqlite_schema` for anything that mentions it:

```sql
SELECT type, name FROM sqlite_schema WHERE sql LIKE '%reviews%';
```

## Emptying a table: DELETE without WHERE

To keep a table — its columns, constraints, indexes, permissions in other systems — but remove every row, use `DELETE` with no `WHERE`:

```sql run
DELETE FROM reviews;

SELECT count(*) AS reviews_left FROM reviews;
```

(`count(*)` counts rows; the Aggregate Functions chapter covers it fully.) The table is still there, empty and ready for new rows. Because `reviews` is not referenced by any other table, nothing stops the delete. Emptying `customers` the same way would fail, because orders and reviews point at customers.

SQLite recognises a `DELETE` with no `WHERE` and, when it can, uses its **truncate optimisation**: it releases the table's storage in one go instead of visiting each row. That is why SQLite never needed a separate `TRUNCATE` command:

```sql run expect-error
TRUNCATE TABLE reviews;
```

*near "TRUNCATE": syntax error*. In SQLite, `DELETE FROM t` is the truncate.

```exercise
c4-empty-reviews
```

### What happens to the ids?

For an `INTEGER PRIMARY KEY` table, the next id is one more than the current largest — so once the table is empty, numbering starts again at 1. With `AUTOINCREMENT`, the highest id ever used is remembered in `sqlite_sequence`, and numbering continues where it left off; to restart it you would also run `DELETE FROM sqlite_sequence WHERE name = 't';`. Restarting ids is only safe when nothing outside the table still refers to the old ones.

> [!DIALECT]
> **PostgreSQL**, **MySQL**, **SQL Server** and **Oracle** have `TRUNCATE TABLE t`, which empties a table much faster than `DELETE` because it deallocates storage instead of deleting rows one by one. It differs from `DELETE` in ways that matter: it takes no `WHERE`, fires no row-level `DELETE` triggers, **resets identity counters** (MySQL and SQL Server always; PostgreSQL with `RESTART IDENTITY`), and refuses tables referenced by foreign keys (PostgreSQL accepts `TRUNCATE ... CASCADE`, which empties the referencing tables too). In PostgreSQL and SQL Server it can be rolled back inside a transaction; in **MySQL** and **Oracle** it commits immediately and cannot be undone.

## Getting disk space back: VACUUM

Deleting rows or dropping tables doesn't shrink an SQLite database file. The freed pages go onto a **free list** inside the file and are reused for future data. That is usually what you want — but after removing a large amount of data for good, you may want the space back:

```sql run
DELETE FROM order_items;                   -- remove a lot of data

SELECT * FROM pragma_freelist_count();     -- pages now unused inside the file
```

Two pages are now free (the bookstore is small). Add a line `VACUUM;` before the `SELECT`, press **Reset** and run again: the free-page count drops to 0. `VACUUM` rebuilds the whole database file, packing the remaining data tightly and defragmenting it along the way.

> [!PERF]
> `VACUUM` copies the entire database, so on a large file it takes time, needs up to twice the disk space while it runs, and holds an exclusive lock — nobody else can write meanwhile. It also cannot run inside a transaction. Run it occasionally, after big deletions, at a quiet time; don't put it in code that runs on every request. (Many teams enable `PRAGMA auto_vacuum` instead, which returns free pages gradually.)

## Dropping other objects

Indexes, views and triggers have their own `DROP` statements, all with the same optional `IF EXISTS`:

```sql
DROP INDEX IF EXISTS idx_books_title;     -- the table and its data are untouched
DROP VIEW IF EXISTS bestsellers;          -- a view stores no data; only the definition goes
DROP TRIGGER IF EXISTS log_price_change;
```

Dropping an index or a view never deletes rows. You will create these objects in later chapters; for now it is enough to know that dropping a *table* also drops the indexes and triggers defined on it, while views that use the table are left behind, broken.

> [!KEY]
> - `DROP TABLE t` removes the table, its rows, indexes and triggers; `IF EXISTS` makes it safe to re-run.
> - With foreign keys on, drop children before parents; dropping a parent of an empty child leaves the child unusable.
> - `DELETE FROM t` (no `WHERE`) empties a table but keeps it — SQLite's equivalent of `TRUNCATE`, which it doesn't support.
> - Elsewhere, `TRUNCATE` is faster but skips triggers, resets identities and may not be rollback-able.
> - Freed space stays in the file until `VACUUM` rebuilds it; run it rarely, outside transactions.
