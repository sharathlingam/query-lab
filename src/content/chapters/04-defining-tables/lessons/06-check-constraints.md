Types say what *kind* of value a column holds. Business rules are usually sharper than that: a price is never negative, a rating is between 1 and 5, a promotion cannot end before it starts, an order's status is one of four words. A **CHECK constraint** writes such a rule into the table, as an expression the database evaluates for every row it inserts or updates. If the expression is false, the write is refused.

Rules in the table beat rules in the application. Applications have bugs, scripts bypass them, and a second app written next year won't know the rule exists. A constraint applies to every write from every source, forever.

## The shape of a CHECK

```sql
-- Column-level: written right after the column it protects
column_name TYPE CHECK (expression)

-- Table-level: written after all the columns, may use several of them
CHECK (expression)

-- Either kind can be given a name
CONSTRAINT constraint_name CHECK (expression)
```

The expression can use the row's columns, operators, `IN`, `BETWEEN`, `LIKE` and most built-in functions. You saw one already: the bookstore's `price REAL NOT NULL CHECK (price >= 0)`.

## Column-level checks

A gift card's balance must never go below zero. The rule is about one column, so it sits right next to it:

```sql run db=empty expect-error
CREATE TABLE gift_cards (
  id            INTEGER PRIMARY KEY,
  code          TEXT NOT NULL,
  balance_cents INTEGER NOT NULL CHECK (balance_cents >= 0)
);

INSERT INTO gift_cards (code, balance_cents) VALUES ('GC-1001', 2500);   -- fine

-- Spend 30.00 on a card holding 25.00
UPDATE gift_cards SET balance_cents = balance_cents - 3000 WHERE code = 'GC-1001';
```

The insert succeeds; the update fails with *CHECK constraint failed: balance_cents >= 0*. CHECK constraints apply to **UPDATE as well as INSERT** — they guard the row's state, no matter how it got there. That is exactly where application bugs hide: the sign-up form validated the balance, but the checkout code that spends it didn't.

## Table-level checks and named constraints

Some rules involve more than one column. A promotion's end date must not be before its start date — neither column is wrong on its own, only the combination. Such rules go after the column list. And because error messages show the constraint, it pays to give rules readable names:

```sql run db=empty expect-error
CREATE TABLE promotions (
  id           INTEGER PRIMARY KEY,
  name         TEXT NOT NULL,
  discount_pct INTEGER NOT NULL
               CONSTRAINT discount_in_range CHECK (discount_pct BETWEEN 1 AND 90),
  starts_on    TEXT NOT NULL,
  ends_on      TEXT NOT NULL,
  CONSTRAINT ends_after_start CHECK (ends_on >= starts_on)
);

INSERT INTO promotions (name, discount_pct, starts_on, ends_on)
VALUES ('Spring sale', 20, '2025-03-01', '2025-03-31');      -- fine

INSERT INTO promotions (name, discount_pct, starts_on, ends_on)
VALUES ('Backwards sale', 20, '2025-03-31', '2025-03-01');   -- rejected
```

The error says *CHECK constraint failed: ends_after_start* — a support engineer knows instantly what went wrong. Without a name, SQLite prints the expression instead, which is fine for short rules and cryptic for long ones. Change the second promotion's dates to valid ones and its discount to `95`, then run again after **Reset**: now `discount_in_range` is the rule that fires.

> [!NOTE]
> SQLite lets a column-level CHECK mention other columns too, so the placement is mostly about readability: one-column rules next to the column, multi-column rules at the end. Stick to that convention — **SQL Server**, for one, rejects a column-level CHECK that refers to a different column.

```exercise
c4-shipment-rules
```

## Allowed values: CHECK with IN

When a column may only hold a few specific values — a status, a format, a plan — list them with `IN`. This is the SQLite way to get what other databases call an *enum*:

```sql run db=empty expect-error
CREATE TABLE editions (
  id      INTEGER PRIMARY KEY,
  book_id INTEGER NOT NULL,
  format  TEXT NOT NULL CHECK (format IN ('hardcover', 'paperback', 'ebook'))
);

INSERT INTO editions (book_id, format) VALUES (1, 'paperback');   -- fine
INSERT INTO editions (book_id, format) VALUES (1, 'Paperback');   -- rejected
```

The comparison is case-sensitive, so `'Paperback'` is refused. That is a feature: one spelling per value means `WHERE format = 'paperback'` finds every paperback. The bookstore's `orders.status` column uses exactly this pattern.

```exercise
c4-subscription-plans
```

## The NULL loophole

Here is the rule that surprises everyone once: **a CHECK passes unless its expression is false — and NULL is not false.** Comparisons with NULL produce NULL ("unknown"), and SQL gives unknown the benefit of the doubt:

```sql run db=empty
CREATE TABLE products (
  id    INTEGER PRIMARY KEY,
  name  TEXT NOT NULL,
  price REAL CHECK (price > 0)
);

INSERT INTO products (name, price) VALUES ('Bookmark', NULL);   -- accepted!

SELECT name, price, price > 0 AS check_result FROM products;
```

`NULL > 0` is NULL, so the row got in. Sometimes that is exactly what you want — a delivery date that is still unknown should not have to satisfy "delivered on or after shipped". When the value is required, the fix is simply to add `NOT NULL` next to the `CHECK`. The two constraints do different jobs: `NOT NULL` says "there must be a value", `CHECK` says "if there is a value, it must obey this rule".

> [!WARNING]
> In a column without a strict type, text can slip past numeric rules too. With `CHECK (price > 0)`, inserting `'free'` succeeds, because SQLite compares any text as *greater than* any number. If the column must hold numbers, use a `STRICT` table, or check the type explicitly: `CHECK (typeof(price) = 'real' AND price > 0)`.

## Practical advice

- **Name important constraints**, especially table-level ones; the name is your error message.
- **Keep each CHECK about one rule.** Two small constraints produce clearer errors than one big `AND`.
- **Remember `NOT NULL`** whenever a value is required — `CHECK` alone lets NULL through.
- **A CHECK must be deterministic**: it cannot use the current time or random values, and it cannot look at other rows or tables (that is what foreign keys and `UNIQUE` are for).
- **Adding a CHECK to an existing SQLite table** requires rebuilding the table — `ALTER TABLE` cannot do it. The lesson on modifying tables shows the pattern.

> [!DIALECT]
> **PostgreSQL**, **SQL Server** and **Oracle** enforce CHECK constraints the same way, NULL loophole included, and can add them later with `ALTER TABLE t ADD CONSTRAINT name CHECK (...)`. **MySQL** only enforces CHECK constraints from version 8.0.16 — older versions parsed them and silently ignored them. PostgreSQL and MySQL also offer real enum types (`CREATE TYPE ... AS ENUM` and `ENUM('a', 'b')`), though many teams prefer CHECK with `IN` or a lookup table because those are easier to change.

> [!KEY]
> - `CHECK (expression)` rejects any INSERT or UPDATE that makes the expression false.
> - Column-level checks protect one column; table-level checks express rules across columns (`ends_on >= starts_on`).
> - `CONSTRAINT name CHECK (...)` makes the error message say which rule broke.
> - `CHECK (col IN ('a', 'b', 'c'))` restricts a column to a fixed set of values (case-sensitive).
> - A CHECK that evaluates to NULL passes — add `NOT NULL` when the value is required.
