Every row needs an identity: something that tells it apart from every other row, forever, so that other tables can point at it. That is the job of the **primary key**. Alongside it sit three everyday constraints you have already used without much ceremony — `NOT NULL`, `UNIQUE` and `DEFAULT`. This lesson looks at all four properly, and at a few SQLite behaviours that catch even experienced developers.

## The column constraints at a glance

| Constraint | Rule | Example |
|---|---|---|
| `PRIMARY KEY` | Identifies each row: unique, and should never be NULL | `id INTEGER PRIMARY KEY` |
| `NOT NULL` | A value is required | `title TEXT NOT NULL` |
| `UNIQUE` | No two rows may share the value (NULLs excepted) | `email TEXT UNIQUE` |
| `DEFAULT` | Value used when an INSERT leaves the column out | `stock INTEGER NOT NULL DEFAULT 0` |

A table has at most **one** primary key — though, as you'll see, that one key may span several columns. It can have as many `UNIQUE` constraints as it needs.

## INTEGER PRIMARY KEY: the rowid

Every ordinary SQLite table has a hidden 64-bit integer column called `rowid`, which is how SQLite physically organises the rows. When you declare a column as exactly `INTEGER PRIMARY KEY`, that column **becomes** the rowid — an alias for it. That is why such ids are generated automatically, and why lookups by them are the fastest in SQLite.

The spelling matters, though. `INT PRIMARY KEY` looks the same, but is *not* a rowid alias:

```sql run db=empty
CREATE TABLE with_integer (id INTEGER PRIMARY KEY, name TEXT);
CREATE TABLE with_int     (id INT PRIMARY KEY,     name TEXT);

INSERT INTO with_integer (name) VALUES ('Ana');
INSERT INTO with_int     (name) VALUES ('Ana');

SELECT 'INTEGER PRIMARY KEY' AS declared, rowid AS row_id, id FROM with_integer
UNION ALL                     -- stacks the two results (more in a later chapter)
SELECT 'INT PRIMARY KEY',     rowid,        id FROM with_int;
```

With `INTEGER PRIMARY KEY`, `id` *is* the rowid and got the value 1. With `INT PRIMARY KEY`, `id` is an ordinary column that happens to be unique — nobody filled it in, so it is `NULL`. Always write `INTEGER PRIMARY KEY` for a generated id in SQLite.

## Are ids ever reused? AUTOINCREMENT

A new rowid is normally one more than the **current** largest rowid. So if you delete the row with the highest id, the next insert can reuse that number:

```sql run db=empty
CREATE TABLE tickets (
  id      INTEGER PRIMARY KEY,
  subject TEXT NOT NULL
);

INSERT INTO tickets (subject) VALUES ('first'), ('second'), ('third');
DELETE FROM tickets WHERE id = 3;
INSERT INTO tickets (subject) VALUES ('fourth');

SELECT * FROM tickets;
```

The fourth ticket got id 3. Usually harmless — but if id 3 was printed on an email or stored in another system, the old reference now points at a different ticket. Change the definition to `id INTEGER PRIMARY KEY AUTOINCREMENT`, press **Reset** and run it again: now the fourth ticket gets id 4. `AUTOINCREMENT` guarantees an id is **never** reused, by recording the highest id ever issued in an internal table called `sqlite_sequence`.

It costs a little extra work on every insert, which is why the SQLite documentation recommends it only when you need that guarantee. Most tables don't: ids that are only referenced inside the database are protected by foreign keys anyway.

## Composite primary keys

Sometimes no single column identifies a row, but a combination does. A customer can put many books on a wishlist and a book can be on many wishlists, but a given customer can list a given book only once. The pair is the identity:

```sql run db=empty expect-error
CREATE TABLE wishlist_items (
  customer_id INTEGER NOT NULL,
  book_id     INTEGER NOT NULL,
  added_on    TEXT    NOT NULL DEFAULT CURRENT_DATE,
  PRIMARY KEY (customer_id, book_id)
);

INSERT INTO wishlist_items (customer_id, book_id) VALUES (1, 7), (1, 38), (2, 7);  -- fine
INSERT INTO wishlist_items (customer_id, book_id) VALUES (1, 7);                   -- duplicate pair
```

Customer 1 can have several books, book 7 can be on several lists, but the pair (1, 7) can appear only once: *UNIQUE constraint failed: wishlist_items.customer_id, wishlist_items.book_id*. A composite key must be declared as a **table constraint** after the columns. Writing `PRIMARY KEY` after two different columns fails with *table has more than one primary key*.

```exercise
c4-composite-key
```

## The NULL quirk: primary keys that allow NULL

The SQL standard says primary-key columns can never be NULL. Because of a bug in early versions that existing applications came to depend on, SQLite enforces that only for `INTEGER PRIMARY KEY` columns, `STRICT` tables and `WITHOUT ROWID` tables. Any other primary key accepts NULLs:

```sql run db=empty
CREATE TABLE countries (
  code TEXT PRIMARY KEY,     -- no NOT NULL!
  name TEXT NOT NULL
);

INSERT INTO countries (code, name) VALUES (NULL, 'Atlantis'), (NULL, 'Lemuria');

SELECT rowid, code, name FROM countries;
```

Two rows with no identity at all — and since NULLs never count as equal, `UNIQUE` doesn't stop them either. The same applies to composite keys: `PRIMARY KEY (customer_id, book_id)` without `NOT NULL` on the columns would let `(NULL, 7)` in twice. The fix is cheap: **add `NOT NULL` to every primary-key column that isn't `INTEGER PRIMARY KEY`**, as the wishlist example does.

```exercise
c4-text-key
```

## Natural keys and surrogate keys

A **natural key** is a value that already identifies the thing in the real world: an ISBN, a country code, an email address. A **surrogate key** is an id invented by the database, with no meaning of its own — the `id INTEGER PRIMARY KEY` every bookstore table uses.

Natural keys look attractive, but the real world is messy: people change email addresses, books get new ISBNs for new editions, and "unique" codes turn out to have exceptions. Every foreign key that copied the old value then has to change too. Surrogate keys never need to change. The common practice is therefore:

- use a **surrogate** `INTEGER PRIMARY KEY` as the identity, and
- protect the natural key with a **`UNIQUE`** constraint, so duplicates are still impossible.

Short, stable, standardised codes (currency codes like `'EUR'`, two-letter country codes) are the classic exception where a natural primary key works well.

## UNIQUE across several columns

`UNIQUE` can span several columns too. A staff username must be unique *within a store*, while email addresses, when present, must be unique across all accounts:

```sql run db=empty expect-error
CREATE TABLE staff_accounts (
  id       INTEGER PRIMARY KEY,
  store_id INTEGER NOT NULL,
  username TEXT    NOT NULL,
  email    TEXT    UNIQUE,
  UNIQUE (store_id, username)
);

INSERT INTO staff_accounts (store_id, username, email) VALUES
  (1, 'sam', NULL),
  (2, 'sam', NULL);                                     -- fine: different stores, NULL emails
INSERT INTO staff_accounts (store_id, username) VALUES (1, 'sam');   -- rejected
```

Two accounts called `sam` are fine in different stores, and two NULL emails don't conflict because NULL never equals NULL. A second `sam` in store 1 breaks the rule.

> [!DIALECT]
> **PostgreSQL**, **MySQL**, **SQL Server** and **Oracle** make primary-key columns `NOT NULL` automatically. Generated ids are spelled differently everywhere: PostgreSQL `GENERATED ALWAYS AS IDENTITY` (or the older `SERIAL`), MySQL `AUTO_INCREMENT`, SQL Server `IDENTITY(1,1)`, Oracle `GENERATED AS IDENTITY`. Their identity counters generally hand out each value only once, much like SQLite's `AUTOINCREMENT`. On NULLs in `UNIQUE` columns, SQL Server is the odd one out: a `UNIQUE` constraint allows only **one** NULL.

> [!KEY]
> - A primary key identifies each row; there is at most one per table, possibly spanning several columns: `PRIMARY KEY (a, b)`.
> - In SQLite, `INTEGER PRIMARY KEY` (exactly that spelling) is the rowid: generated automatically and fast. `INT PRIMARY KEY` is not.
> - Without `AUTOINCREMENT`, the id of a deleted last row can be reused; add it only if ids must never repeat.
> - Non-integer primary keys accept NULL in ordinary SQLite tables — always add `NOT NULL`.
> - Prefer a surrogate id plus `UNIQUE` on the natural key; `UNIQUE (a, b)` enforces uniqueness of a combination.
