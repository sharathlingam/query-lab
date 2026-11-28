Until now you have only *read* data. Real applications write all day long: a customer signs up, a book arrives in the catalogue, an order is placed. Each of those is an `INSERT` — a new row added to a table.

A useful picture: a table is a stack of paper forms with strictly defined fields. `INSERT` fills in a fresh form and hands it to the database clerk, who checks every field against the table's rules (required fields, allowed values, links to other tables) before filing it. If any rule is broken, the whole form is handed back with a note saying which rule failed.

> [!TIP]
> Every playground in this chapter has its own private copy of the bookstore. Insert, update and delete as much as you like — **Reset** puts the data back. Running an `INSERT` twice inserts twice, so reset if the results look doubled.

## The shape of an INSERT

```sql
INSERT INTO table_name (column1, column2, column3)
VALUES (value1, value2, value3);
```

The column list says which fields you are filling; the `VALUES` list supplies them **by position** — the first value goes into the first listed column, and so on.

## Adding one row

A new publisher has signed with the store. Run this, then look at the last row of the output:

```sql run
INSERT INTO publishers (name, country, founded_year)
VALUES ('Harbor Lights Press', 'USA', 2019);

SELECT * FROM publishers;
```

You never supplied an `id`, yet the new row has `id = 9`. Because `publishers.id` is declared `INTEGER PRIMARY KEY`, SQLite generates a value for you: one more than the largest id currently in the table. That is the normal way to insert — let the database pick the key, then read it back if you need it (you will see how with `RETURNING` below).

### Always write the column list

SQL lets you skip the column list, in which case you must supply a value for *every* column, in the exact order the table defines them:

```sql
-- Fragile: depends on the table's column order, and breaks when a column is added
INSERT INTO publishers VALUES (9, 'Harbor Lights Press', 'USA', 2019);
```

This works today and fails tomorrow. When someone adds a `website` column, the statement errors with *table publishers has 5 columns but 4 values were supplied*. Worse, if two neighbouring columns have the same type — `first_name` and `last_name`, say — and someone reorders them, the statement keeps running and silently swaps every name it inserts. A column list makes the statement say exactly what it means, regardless of how the table evolves.

## Several rows at once

One `INSERT` can add many rows: separate each parenthesised row with a comma.

```sql run
INSERT INTO authors (name, country, birth_year) VALUES
  ('Mina Castellano', 'Spain', 1987),
  ('Theo Akande', 'Nigeria', NULL),
  ('June Park', NULL, 1995);

SELECT * FROM authors WHERE id > 25;
```

Write `NULL` (no quotes) when a value is unknown. `'NULL'` in quotes would store the four-letter word "NULL", which is a very different thing.

A multi-row `INSERT` is a single statement, and a statement is **all or nothing**: if the third row broke a rule, none of the three would be inserted. That is usually exactly what you want — no half-finished imports.

```exercise
c3-new-publishers
```

## Defaults, generated ids and RETURNING

Columns you leave out of the column list get their **default** value, or `NULL` if the table defines no default. The `books` table declares `stock INTEGER NOT NULL DEFAULT 0`, so a book added without a stock figure starts at zero.

Adding `RETURNING` to the end of an `INSERT` hands back the row as it was actually stored — generated id and defaults included — with no second query needed:

```sql run
INSERT INTO books (title, author_id, category_id, price)
VALUES ('Pocket Guide to Joins', 3, 13, 19.99)
RETURNING id, title, publisher_id, price, stock, pages;
```

The book got `id = 61`, `stock = 0` from the default, and `NULL` for the optional `publisher_id` and `pages`. Applications use `RETURNING id` constantly: after inserting an order, you need its new id to insert the order's line items.

> [!NOTE]
> Open the **Schema** panel on any playground to see each column's type, whether it is required and its default. Before inserting into an unfamiliar table, that is the first place to look.

## When the database says no

The rules declared on a table are called **constraints**, and the database checks them on every row you write. Here a new sign-up uses an email address that already belongs to a customer:

```sql run expect-error
INSERT INTO customers (first_name, last_name, email, country, joined_at)
VALUES ('Sara', 'Brown', 'sara.brown@example.com', 'Germany', '2025-01-10');
```

The message names the rule and the column: *UNIQUE constraint failed: customers.email*. Learning to read these messages saves a lot of guessing. The ones you will meet most often:

| Error | What it means | Typical fix |
|---|---|---|
| `NOT NULL constraint failed: books.title` | A required column got no value (or `NULL`) | Supply the value, or check your column list |
| `UNIQUE constraint failed: customers.email` | Another row already has this value | Find the existing row; maybe you want an upsert |
| `CHECK constraint failed: price >= 0` | The value breaks a declared rule | Fix the value; the message shows the rule |
| `FOREIGN KEY constraint failed` | You pointed at a row that does not exist, e.g. `author_id = 99` | Insert the parent row first, or fix the id |
| `3 values for 2 columns` | The column list and the `VALUES` list differ in length | Count both lists |

> [!WARNING]
> SQLite's foreign-key message does not say *which* column is wrong. When a table has several foreign keys (`books` has three), check each id you supplied against its parent table.

## Copying rows with INSERT … SELECT

Instead of `VALUES`, you can feed an `INSERT` with a query. Every row the `SELECT` returns becomes a new row. Here we create a small table to track the prices of database books and fill it in one statement:

```sql run
CREATE TABLE price_watch (
  book_id INTEGER PRIMARY KEY,
  title   TEXT NOT NULL,
  price   REAL NOT NULL
);

INSERT INTO price_watch (book_id, title, price)
SELECT id, title, price
FROM books
WHERE category_id = 13;   -- Databases

SELECT * FROM price_watch;
```

The selected columns are matched to the column list **by position**, not by name — `id` lands in `book_id` because it comes first. This pattern is everywhere in practice: archiving old rows, filling a staging table, back-filling a new table from an existing one. (`CREATE TABLE` gets a full treatment in the next chapter.)

## Insert, unless it already exists

A very common requirement is "add this row — but if it already exists, do something sensible instead of failing". SQLite gives you three tools:

| Statement | On a conflict (duplicate key or unique value) |
|---|---|
| `INSERT OR IGNORE INTO ...` | Skips the conflicting row silently; the others are inserted |
| `INSERT OR REPLACE INTO ...` | **Deletes** the existing row, then inserts the new one |
| `INSERT ... ON CONFLICT (col) DO UPDATE SET ...` | Updates the existing row in place — an **upsert** |

The upsert is the one you will want most often. A delivery arrives with stock for two books; one is already on the shelf list, one is new:

```sql run db=empty
CREATE TABLE stock_levels (
  isbn     TEXT NOT NULL PRIMARY KEY,
  quantity INTEGER NOT NULL,
  shelf    TEXT
);
INSERT INTO stock_levels (isbn, quantity, shelf) VALUES
  ('978-0001', 5, 'A1'),
  ('978-0002', 2, 'B4');

-- The delivery: one ISBN we already stock, one we don't.
INSERT INTO stock_levels (isbn, quantity) VALUES
  ('978-0002', 10),
  ('978-0003', 4)
ON CONFLICT (isbn) DO UPDATE SET quantity = quantity + excluded.quantity;

SELECT * FROM stock_levels;
```

Inside `DO UPDATE`, a plain column name (`quantity`) means the value already in the table, and `excluded.quantity` means the value you tried to insert. So `978-0002` goes from 2 to 12, keeps its shelf, and `978-0003` is inserted normally. The column in `ON CONFLICT (isbn)` must be a primary key or have a `UNIQUE` constraint — that is what defines a "conflict".

Now experiment: press **Reset**, replace the delivery statement with `INSERT OR REPLACE INTO stock_levels (isbn, quantity) VALUES ('978-0002', 10), ('978-0003', 4);` and run again. `978-0002` now has quantity 10 and **no shelf**. Try `INSERT OR IGNORE` too: the quantity stays at 2.

> [!WARNING]
> `INSERT OR REPLACE` is not an update. It deletes the old row and inserts a brand-new one, so every column you did not supply is reset to its default or `NULL`, an `INTEGER PRIMARY KEY` row gets a new id, and if other rows point at the old one (a customer with orders), the delete is blocked by the foreign key. When you mean "update it if it exists", write an upsert.

```exercise
c3-cart-upsert
```

> [!DIALECT]
> **PostgreSQL** uses the same `ON CONFLICT (...) DO UPDATE SET ... = EXCLUDED.col` syntax and `RETURNING`; instead of `INSERT OR IGNORE` it writes `ON CONFLICT DO NOTHING`. **MySQL** writes upserts as `INSERT ... ON DUPLICATE KEY UPDATE quantity = quantity + VALUES(quantity)` (newer versions prefer an alias: `INSERT ... AS new ON DUPLICATE KEY UPDATE quantity = quantity + new.quantity`), has `INSERT IGNORE` and `REPLACE INTO`, and no `RETURNING` — you call `LAST_INSERT_ID()` afterwards. **SQL Server** has no `ON CONFLICT`; you use `MERGE` (or an `UPDATE`, then an `INSERT` if nothing was updated, inside a transaction), and `OUTPUT inserted.id` plays the role of `RETURNING`.

> [!KEY]
> - `INSERT INTO t (cols) VALUES (...), (...);` adds rows; always write the column list.
> - Omitted columns get their `DEFAULT` (or `NULL`); an `INTEGER PRIMARY KEY` is generated for you, and `RETURNING` shows what was stored.
> - Constraint errors name the broken rule — read them; a multi-row insert fails as a whole.
> - `INSERT ... SELECT` copies query results into a table, matching columns by position.
> - For "insert or update", use `ON CONFLICT (key) DO UPDATE SET col = excluded.col`; `OR REPLACE` deletes and re-creates the row.
