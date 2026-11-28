Data goes stale the moment it is written. Customers move, prices change, books are sold and restocked. `UPDATE` changes values in rows that already exist.

Think of an `UPDATE` as two steps glued together: **find** the rows (with a `WHERE` clause — the same `WHERE` you already use in `SELECT`), then **rewrite** some of their cells (with `SET`). Every row the `WHERE` matches is changed; every row it doesn't match is left alone. That simple rule is both the power and the danger of `UPDATE`.

## The shape of an UPDATE

```sql
UPDATE table_name
SET column1 = new_value1,
    column2 = new_value2
WHERE condition;
```

Columns you don't mention in `SET` keep their current values. The `WHERE` clause is optional as far as SQL is concerned — which is exactly the problem, as you will see.

## Changing one row

Customer 9, Omar Jensen, has moved from London to Manchester and finally given us a phone number. Two columns change, so `SET` lists both, separated by a comma:

```sql run
UPDATE customers
SET city  = 'Manchester',
    phone = '+44-161-555-0142'
WHERE id = 9;

SELECT id, first_name, last_name, phone, city FROM customers WHERE id = 9;
```

Targeting a row by its **primary key** is the safest kind of update: an id matches exactly one row, by definition. Filtering on something like `first_name = 'Omar'` would also hit customer 14, Omar Kowalski — names are not unique.

```exercise
c3-update-contact
```

## Expressions that use the current value

The right-hand side of `SET` can be any expression, and it may use the row's **current** values. That is how you write "add ten to the stock" rather than "set the stock to some number you looked up earlier":

```sql run
UPDATE books
SET stock = stock + 10
WHERE stock < 5
RETURNING id, title, stock;
```

For each matching book, SQLite reads the old `stock`, adds 10 and writes the result. `RETURNING` works on `UPDATE` just as on `INSERT`: it lists the rows as they are *after* the change, which makes a handy receipt. The chips above the result also show how many rows were affected.

All expressions in a `SET` are computed from the row's values **before** the update. So `SET price = price * 1.1, stock = stock - 1` uses the old price and the old stock, no matter the order you write them in.

> [!TIP]
> Make updates *relative* whenever the change is relative. `SET stock = stock - 1` is correct even if another sale happened a second ago; `SET stock = 41` (because you read 42 earlier) silently overwrites that sale.

## Preview with SELECT first

Here is the habit that separates careful developers from people with stories about the day they broke production: **before running an `UPDATE`, run a `SELECT` with the same `WHERE`.** If the preview shows the rows you expect, swap the `SELECT ... FROM` for `UPDATE ... SET`.

```sql run
-- Step 1: which books would a "Children's books +1.00" change touch?
SELECT id, title, price
FROM books
WHERE category_id = 4;
```

Four books, all for children. Now edit the playground into the real thing — replace the `SELECT` with `UPDATE books SET price = price + 1`, keep the `WHERE` exactly as it is, and run it. Because the `WHERE` clause did not change, you know precisely which rows you just updated.

> [!WARNING]
> An `UPDATE` without `WHERE` changes **every row in the table**. `UPDATE books SET price = 9.99;` reprices all 60 books, instantly, with no confirmation and no undo button. Write the `WHERE` clause first, and preview it.

## Rehearse risky changes in a transaction

A transaction lets you make a change, look at it, and then decide. `BEGIN` starts one; `ROLLBACK` throws away everything since `BEGIN`; `COMMIT` keeps it.

```sql run
BEGIN;

UPDATE books SET price = 0;   -- the classic mistake: no WHERE

ROLLBACK;                     -- undo everything since BEGIN

SELECT id, title, price FROM books WHERE id <= 5;
```

The chip above the result says the `UPDATE` touched 60 rows, yet the prices are intact, because `ROLLBACK` reversed it. On a real system, the professional pattern for a risky change is: `BEGIN`, run the `UPDATE`, run a `SELECT` to check the result, then `COMMIT` if it looks right or `ROLLBACK` if it doesn't. Change `ROLLBACK` to `COMMIT` here (after **Reset**) to see the damage stick.

> [!NOTE]
> Even without `BEGIN`, a single statement is all-or-nothing. `UPDATE books SET stock = stock - 5;` fails with *CHECK constraint failed: stock >= 0* because a few books have fewer than 5 copies — and *no* book is changed, not even the ones that had plenty. The database never leaves a statement half-applied.

## Updating with values from another table

Sometimes the rows to change are identified by data in a *different* table: "discount every book from a UK publisher". The `books` table only stores `publisher_id`; the country lives in `publishers`. SQLite supports `UPDATE ... FROM`, which brings a second table into the statement so the `WHERE` can connect them:

```sql run
UPDATE books
SET price = ROUND(price * 0.9, 2)
FROM publishers
WHERE books.publisher_id = publishers.id
  AND publishers.country = 'UK'
RETURNING books.id, books.title, books.price;
```

`books.publisher_id = publishers.id` pairs each book with its publisher (you will study this kind of matching properly in the Multi-Table Queries chapter), and the second condition keeps only UK publishers. `ROUND(..., 2)` keeps prices to whole cents — without it, `18.99 * 0.9` would be stored as `17.090999999999998`.

The same change can be written with a list of ids produced by a small query inside parentheses:

```sql
UPDATE books
SET price = ROUND(price * 0.9, 2)
WHERE publisher_id IN (SELECT id FROM publishers WHERE country = 'UK');
```

The inner `SELECT` returns the ids `2` and `8`, and the outer `WHERE` becomes `publisher_id IN (2, 8)`. This is a **subquery**; Chapter 8 covers them in depth, but this simple "list of ids" form is worth knowing now because it is so common in updates and deletes.

```exercise
c3-price-tiers
```

> [!DIALECT]
> **PostgreSQL** has the same `UPDATE ... FROM` and `RETURNING`. **SQL Server** also has `UPDATE ... FROM`, but uses `OUTPUT inserted.*` instead of `RETURNING`. **MySQL** writes the multi-table form as `UPDATE books JOIN publishers ON ... SET ...` and has no `RETURNING`. MySQL also evaluates `SET` assignments left to right, so in `SET price = price * 1.1, old_price = price` the second assignment sees the *new* price — SQLite and PostgreSQL would use the old one. The `IN (SELECT ...)` version works everywhere, which makes it a safe choice in scripts that must run on several databases.

> [!KEY]
> - `UPDATE t SET col = value, ... WHERE condition;` changes only the rows the `WHERE` matches — without `WHERE`, every row.
> - `SET` expressions can use the row's current values (`stock = stock + 10`); all are computed from the old values.
> - Preview with a `SELECT` using the same `WHERE`, then turn it into the `UPDATE`.
> - Wrap risky changes in `BEGIN` … `COMMIT`/`ROLLBACK`; a single failing statement changes nothing.
> - Use `UPDATE ... FROM` or `WHERE id IN (SELECT ...)` when the condition lives in another table; `RETURNING` shows what changed.
