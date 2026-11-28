Placing an order in the bookstore isn't one change, it's several: insert a row into `orders`, insert a row into `order_items` for each book, and reduce each book's `stock`. Now imagine the server loses power after the order is inserted but before the stock is reduced. The data now claims a sale happened while the shelf count says it didn't. Nobody wrote a bug, yet the database is wrong.

A **transaction** prevents this. It groups statements into a single unit that either happens **completely** or **not at all**. If anything goes wrong in the middle, the database returns to exactly the state it was in before the transaction started.

## ACID: four guarantees

Transactions are described by four properties, each preventing a specific kind of disaster:

- **Atomicity** — all or nothing. The order, its items and the stock changes are committed together or not at all; a crash halfway leaves no trace of the half-finished order.
- **Consistency** — every committed state obeys the rules you declared. `CHECK (stock >= 0)` means no transaction can commit a negative stock level, and foreign keys mean no committed order item can point at a missing order.
- **Isolation** — concurrent transactions don't see each other's half-done work. Two customers buying the last copy of *A Quiet Poison* at the same moment must not both succeed.
- **Durability** — once COMMIT returns, the change survives a crash or power cut, because it has been written to stable storage (in SQLite, through its journal or write-ahead log).

## The syntax

```sql
BEGIN;              -- start a transaction (also: BEGIN TRANSACTION)
  -- statements...
COMMIT;             -- make every change permanent
-- or
ROLLBACK;           -- undo every change since BEGIN
```

Here is a complete order placed as one transaction. Run it and look at the new order and the reduced stock:

```sql run
BEGIN;

INSERT INTO orders (id, customer_id, employee_id, order_date, status)
VALUES (221, 5, NULL, '2025-01-10', 'pending');

INSERT INTO order_items (order_id, book_id, quantity, unit_price)
VALUES (221, 47, 1, 39.99),
       (221, 48, 2, 49.99);

UPDATE books SET stock = stock - 1 WHERE id = 47;
UPDATE books SET stock = stock - 2 WHERE id = 48;

COMMIT;

SELECT o.id, o.status, oi.book_id, oi.quantity, b.stock
FROM orders o
JOIN order_items oi ON oi.order_id = o.id
JOIN books b        ON b.id = oi.book_id
WHERE o.id = 221;
```

Until COMMIT runs, none of these changes are visible to other connections, and all of them can still be undone.

### Changing your mind with ROLLBACK

ROLLBACK throws away everything since BEGIN. Here someone starts purging cancelled orders, then thinks better of it:

```sql run
BEGIN;

DELETE FROM order_items
WHERE order_id IN (SELECT id FROM orders WHERE status = 'cancelled');
DELETE FROM orders WHERE status = 'cancelled';

ROLLBACK;

SELECT (SELECT COUNT(*) FROM orders)      AS orders,
       (SELECT COUNT(*) FROM order_items) AS items;
```

Both counts are back to 220 and 374. Change ROLLBACK to COMMIT, press **Reset** and run again to see the deletions stick. This "BEGIN, change, check, then decide" habit is the safest way to run any risky DELETE or UPDATE by hand.

## Autocommit mode

You've run hundreds of INSERTs and UPDATEs in this course without writing BEGIN. Outside an explicit transaction, SQLite runs in **autocommit mode**: every statement is its own little transaction, committed the moment it finishes. A single statement is always atomic — an `UPDATE` that touches 50 rows changes all 50 or none — but two statements in a row are not atomic together. As soon as a change needs more than one statement, wrap it in BEGIN ... COMMIT.

> [!PERF]
> Each commit must wait for the disk to confirm the write. Inserting 10,000 rows in autocommit mode means 10,000 separate commits; wrapping them in one transaction means one. For bulk loads that is often the difference between minutes and a second.

## When a statement fails mid-transaction

What happens if one statement inside a transaction fails? Book 3 has only 1 copy in stock, so the second UPDATE below breaks the `CHECK (stock >= 0)` rule:

```sql run expect-error
BEGIN;
UPDATE books SET stock = stock + 5 WHERE id = 1;   -- succeeds
UPDATE books SET stock = stock - 5 WHERE id = 3;   -- violates CHECK (stock >= 0)
COMMIT;
```

The failing statement is undone, and execution stops before COMMIT. But notice what SQLite does **not** do: it doesn't roll back the whole transaction. The transaction is still open, and the first UPDATE is still pending inside it. If you now ran COMMIT, book 1 would gain 5 copies that never came from book 3. Running it again here fails with *cannot start a transaction within a transaction* — run `ROLLBACK;` on its own (or press Reset) to close it.

The rule for application code is therefore: **if any statement in a transaction fails, roll back**, then retry or report the error. Most database libraries offer a helper that does exactly that.

> [!WARNING]
> Don't rely on errors to protect your data. A CHECK constraint is a last line of defence; your logic should notice the problem first. A common pattern is a *guarded update* that only changes the row when the rule holds, followed by a check of how many rows changed:
>
> ```sql
> UPDATE books SET stock = stock - 2 WHERE id = 3 AND stock >= 2;
> SELECT changes();   -- 0 means "not enough stock": the application rolls back
> ```

## Savepoints: partial rollback

Sometimes you want to undo *part* of a transaction. A **savepoint** marks a point inside it that you can roll back to without abandoning the work before it:

```sql run
BEGIN;
INSERT INTO orders (id, customer_id, order_date, status)
VALUES (221, 5, '2025-01-10', 'pending');
INSERT INTO order_items (order_id, book_id, quantity, unit_price)
VALUES (221, 47, 1, 39.99);
UPDATE books SET stock = stock - 1 WHERE id = 47;

SAVEPOINT gift;                    -- try adding a free gift book
INSERT INTO order_items (order_id, book_id, quantity, unit_price)
VALUES (221, 58, 1, 0);
UPDATE books SET stock = stock - 1 WHERE id = 58;
ROLLBACK TO gift;                  -- promotion has ended: undo only the gift
RELEASE gift;                      -- forget the savepoint

COMMIT;
SELECT book_id, quantity, unit_price FROM order_items WHERE order_id = 221;
```

The order and its paid item are committed; the gift line and its stock change are gone. `ROLLBACK TO name` undoes everything after the savepoint but keeps the transaction open; `RELEASE name` removes the savepoint and keeps its changes. Savepoints can be nested, which is how frameworks implement "nested transactions".

```exercise
c10-cancel-order
```

## Isolation: what concurrent transactions can see

On a busy server, hundreds of transactions run at once. Perfect isolation — every transaction behaving as if it ran alone, one after another — is called **serializable**. It's also the most expensive, so databases offer weaker **isolation levels** that allow specific anomalies:

| Anomaly | Bookstore example |
|---|---|
| **Dirty read** | A report reads a price that another transaction changed but then rolled back — a price that never officially existed. |
| **Non-repeatable read** | Your transaction reads book 3's stock twice and gets 1, then 0, because another transaction sold the last copy and committed in between. |
| **Phantom read** | You count pending orders twice in one transaction and get 4, then 5, because someone inserted a new pending order. |
| **Lost update** | Two clerks read stock 10, both subtract 1 and write 9. One sale has vanished. |

| Level | Dirty read | Non-repeatable read | Phantom read |
|---|---|---|---|
| READ UNCOMMITTED | possible | possible | possible |
| READ COMMITTED | prevented | possible | possible |
| REPEATABLE READ | prevented | prevented | possible (standard) |
| SERIALIZABLE | prevented | prevented | prevented |

The lost-update example is also why `UPDATE books SET stock = stock - 1` (read and write in one statement) is safer than reading stock into your application and writing back a computed number.

> [!DIALECT]
> | Database | Default isolation | Notes |
> |---|---|---|
> | **SQLite** | Serializable | One writer at a time for the whole database; readers see a consistent snapshot. Use `BEGIN IMMEDIATE` to take the write lock up front. |
> | **PostgreSQL** | READ COMMITTED | READ UNCOMMITTED behaves like READ COMMITTED. After any error, the whole transaction is marked failed and refuses further commands until ROLLBACK. |
> | **MySQL (InnoDB)** | REPEATABLE READ | DDL such as CREATE TABLE silently commits the open transaction. |
> | **SQL Server** | READ COMMITTED | Uses locks by default; snapshot-based READ COMMITTED can be switched on per database. |

### Deadlocks

In server databases, transactions lock the rows they change. Suppose transaction A updates book 1 and then wants book 2, while transaction B has already updated book 2 and now wants book 1. Each waits for the other forever — a **deadlock**. The database detects the cycle, picks one transaction as the "victim", rolls it back and returns an error; the application should simply retry it. You make deadlocks rarer by keeping transactions short and by touching rows in a consistent order (for example, always by ascending book id). SQLite's single-writer design avoids classic deadlocks, but a second writer gets a *database is locked* (busy) error instead and must wait or retry.

> [!KEY]
> - A transaction makes several statements **atomic**: `BEGIN` ... `COMMIT` keeps them all, `ROLLBACK` undoes them all.
> - ACID = Atomicity, Consistency, Isolation, Durability.
> - Without BEGIN, each statement commits on its own (autocommit). Batch bulk writes into one transaction.
> - In SQLite a failed statement doesn't end the transaction — your code must ROLLBACK.
> - `SAVEPOINT`, `ROLLBACK TO` and `RELEASE` undo part of a transaction.
> - Isolation levels trade anomalies (dirty, non-repeatable, phantom reads) for concurrency; SQLite is serializable, PostgreSQL and SQL Server default to READ COMMITTED, MySQL to REPEATABLE READ.
