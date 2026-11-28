A column called `author_id` is only a promise that its values match some `authors.id`. Promises get broken: a typo in an import script, a delete that forgot about related rows, two programs that disagree on the rules. A **foreign key constraint** turns the promise into a rule the database enforces. Every non-NULL value in the child column must exist in the parent table, and the database decides what happens when someone tries to break that.

Rows that point at something that no longer exists are called **orphans**. An order line for a book that was deleted is an orphan; so is an order for a customer id that never existed. Foreign keys exist to make orphans impossible.

## Declaring a foreign key

There are two ways to write it. On a single column, add `REFERENCES parent(column)` to the column definition. Or list it as a separate **table-level** constraint, which is also the only way to write a foreign key that spans several columns:

```sql
-- Column level
CREATE TABLE books (
  id        INTEGER PRIMARY KEY,
  title     TEXT NOT NULL,
  author_id INTEGER NOT NULL REFERENCES authors(id)
);

-- Table level (same meaning), with an action
CREATE TABLE books (
  id        INTEGER PRIMARY KEY,
  title     TEXT NOT NULL,
  author_id INTEGER NOT NULL,
  FOREIGN KEY (author_id) REFERENCES authors(id) ON DELETE RESTRICT
);
```

The referenced column must be the parent's primary key or have a UNIQUE constraint, so that each value identifies exactly one parent row. Point a foreign key at a non-unique column and SQLite refuses to use it, with a *foreign key mismatch* error.

The bookstore declares its foreign keys this way. You can list them with a pragma function:

```sql run
SELECT "table" AS parent, "from" AS child_column, "to" AS parent_column, on_delete
FROM pragma_foreign_key_list('books');
```

Three foreign keys, all with `NO ACTION`, the default behaviour when you don't specify one.

## What enforcement looks like

Try to add a book by an author who doesn't exist:

```sql run expect-error
INSERT INTO books (title, author_id, category_id, price)
VALUES ('A Book by Nobody', 99, 12, 19.99);
```

*FOREIGN KEY constraint failed*. The same check guards the parent side. Grace Holloway (author 13) has three books, so deleting her would orphan them:

```sql run expect-error
DELETE FROM authors WHERE id = 13;
```

Refused again. Deleting an author with **no** books is fine, because nothing points at them:

```sql run
DELETE FROM authors WHERE id = 24;

SELECT id, name FROM authors WHERE id >= 22;
```

A NULL in a foreign key column is never checked. That's how optional relationships work: `books.publisher_id` can be NULL for self-published books, but if it holds a number, that publisher must exist.

## PRAGMA foreign_keys: SQLite's off switch

Every database in Query Lab has foreign key enforcement turned on. **Plain SQLite does not.** For backwards compatibility, SQLite ignores foreign key constraints unless each connection runs:

```sql
PRAGMA foreign_keys = ON;
```

You can check the current setting:

```sql run
PRAGMA foreign_keys;
```

`1` means on. In a fresh `sqlite3` shell, or in an app that opens a database file without that line, you'd see `0`, and every example above would have succeeded and left orphans behind.

> [!WARNING]
> If you use SQLite in your own projects, run `PRAGMA foreign_keys = ON;` every time your application opens a connection. The setting isn't saved in the database file, and it can't be changed in the middle of a transaction (the command is silently ignored there). Declaring foreign keys in CREATE TABLE is not enough on its own.

> [!DIALECT]
> PostgreSQL, SQL Server, Oracle and MySQL (with its default InnoDB storage engine) always enforce foreign keys; there's no per-connection switch to forget. MySQL's older MyISAM engine accepts the syntax and ignores it.

## ON DELETE and ON UPDATE: choosing what happens

When a parent row is deleted (or its key changed) while children still point at it, the foreign key's **action** decides what happens:

| Action | When the parent is deleted... |
|---|---|
| `NO ACTION` (default) | The delete fails if children still exist |
| `RESTRICT` | The delete fails, checked immediately |
| `CASCADE` | The children are deleted too |
| `SET NULL` | The children's foreign key is set to NULL |
| `SET DEFAULT` | The children's foreign key is set to the column's default |

`NO ACTION` and `RESTRICT` both refuse the delete. The difference is timing: RESTRICT checks at once, while NO ACTION checks at the end of the statement, or at commit time if the constraint is declared `DEFERRABLE INITIALLY DEFERRED`. For everyday use, treat them as the same.

Watch CASCADE and SET NULL in action:

```sql run db=empty
CREATE TABLE publishers (id INTEGER PRIMARY KEY, name TEXT NOT NULL);
CREATE TABLE books (
  id           INTEGER PRIMARY KEY,
  title        TEXT NOT NULL,
  publisher_id INTEGER REFERENCES publishers(id) ON DELETE SET NULL
);
CREATE TABLE book_reviews (
  id      INTEGER PRIMARY KEY,
  book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  rating  INTEGER NOT NULL
);

INSERT INTO publishers VALUES (1, 'Paperkite'), (2, 'Lantern House');
INSERT INTO books VALUES (1, 'Neon Tide', 1), (2, 'Rust Planet', 1), (3, 'Orbit of Glass', 2);
INSERT INTO book_reviews VALUES (1, 1, 5), (2, 1, 4), (3, 3, 2);

DELETE FROM publishers WHERE id = 1;   -- its books stay, with publisher_id = NULL
DELETE FROM books WHERE id = 1;        -- its reviews are deleted with it

SELECT b.id, b.title, b.publisher_id, r.id AS review_id, r.rating
FROM books b
LEFT JOIN book_reviews r ON r.book_id = b.id
ORDER BY b.id;
```

Deleting Paperkite set `publisher_id` to NULL on *Neon Tide* and *Rust Planet*. Deleting *Neon Tide* removed its two reviews automatically. To compare, press **Reset** (it restores both the code and an empty database), delete the words `ON DELETE CASCADE` from the `book_reviews` definition, and run: now the second DELETE fails, because the reviews would be orphaned.

`ON UPDATE` takes the same actions and fires when the parent's key value changes. `ON UPDATE CASCADE` rewrites every child to the new key. With auto-numbered `id` columns that never change, you rarely need it; it matters when the key is a meaningful code, like a country code or a product SKU.

### Choosing a policy

Ask what the child row *means* without its parent:

- **The child is part of the parent: CASCADE.** An order line is meaningless without its order. Deleting an order should take its lines with it.
- **The child is history you must keep: RESTRICT / NO ACTION.** Orders reference customers. You must not lose sales records because someone deleted a customer, so refuse the delete and deactivate the customer instead.
- **The link is optional: SET NULL.** If a publisher is removed, its books still exist; they just have an unknown publisher. The column must be nullable, or the SET NULL itself fails.

> [!WARNING]
> CASCADE chains. If `orders` cascades from `customers` and `order_items` cascades from `orders`, one `DELETE FROM customers WHERE id = 5` silently removes a customer, all of their orders and every line of those orders. That's sometimes exactly right (deleting a test account) and sometimes a disaster (deleting a real customer). Use it where the child truly can't exist alone.

```exercise
c5-wishlist-fk
```

## Index your foreign key columns

Whenever a parent row is deleted or its key changes, the database must find any child rows that point at it. And almost every join you write uses the foreign key column. SQLite automatically indexes primary keys, but **not** foreign key columns. Without an index, each of those lookups reads the entire child table:

```sql run
EXPLAIN QUERY PLAN
SELECT * FROM order_items WHERE book_id = 7;
```

`SCAN order_items` means "read every row". Add an index and ask again:

```sql run
CREATE INDEX IF NOT EXISTS idx_order_items_book_id ON order_items(book_id);

EXPLAIN QUERY PLAN
SELECT * FROM order_items WHERE book_id = 7;
```

Now it's `SEARCH ... USING INDEX`, which jumps straight to the matching rows.

> [!PERF]
> As a default, create an index on every foreign key column of a table that will grow: `order_items(order_id)`, `order_items(book_id)`, `orders(customer_id)`. With 374 order lines it makes no visible difference; with 50 million, deleting a single book could otherwise scan all 50 million lines to check for references. PostgreSQL doesn't index foreign keys automatically either; MySQL's InnoDB does.

## Finding orphans that already exist

Foreign keys only check data as it is *written*. If rows were loaded while enforcement was off (a bulk import, an old app that never ran the pragma), orphans may already be sitting in your tables. `PRAGMA foreign_key_check` lists every row that violates a foreign key:

```sql run db=empty
CREATE TABLE authors (id INTEGER PRIMARY KEY, name TEXT NOT NULL);
CREATE TABLE books (id INTEGER PRIMARY KEY, title TEXT NOT NULL,
                    author_id INTEGER REFERENCES authors(id));
INSERT INTO authors VALUES (1, 'Priya Raman');

PRAGMA foreign_keys = OFF;      -- simulate a careless import
INSERT INTO books VALUES (1, 'Indexes Explained', 1), (2, 'Lost Manuscript', 7);
PRAGMA foreign_keys = ON;

PRAGMA foreign_key_check;
```

It reports the child table, the `rowid` of the offending row, the parent table it should point at, and which of the table's foreign keys failed. Here book 2 points at an author 7 who doesn't exist. Turning enforcement back on didn't complain about it: existing rows are only checked when you ask.

You can find the same rows with an anti-join from the previous lessons, which also lets you choose the columns you see:

```exercise
c5-orphan-lines
```

> [!KEY]
> - A **foreign key constraint** makes the database reject values that don't exist in the parent table, and deletes that would leave orphans.
> - Declare it with `REFERENCES parent(col)` on the column, or `FOREIGN KEY (col) REFERENCES parent(col)` at table level; the parent column must be a primary key or UNIQUE.
> - **Plain SQLite ignores foreign keys** until each connection runs `PRAGMA foreign_keys = ON` (Query Lab does this for you).
> - `ON DELETE` / `ON UPDATE` choose the policy: **NO ACTION/RESTRICT** refuse, **CASCADE** follows, **SET NULL** detaches.
> - Index foreign key columns; SQLite doesn't do it for you.
> - `PRAGMA foreign_key_check` or an anti-join finds orphans that slipped in while enforcement was off.
