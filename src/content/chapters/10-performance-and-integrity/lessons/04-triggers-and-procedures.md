Constraints like NOT NULL, CHECK and FOREIGN KEY let the database refuse bad data. But some rules are about *changes*, not states: "record every time an order's status changes", "a delivered order can never become un-delivered", "when a review is added, update the book's review count". A CHECK constraint can't express these, because it only sees the row as it is now, not what it was before.

A **trigger** is a block of SQL that the database runs automatically when a row is inserted, updated or deleted. Think of it as an "on change" event handler that lives inside the database. Because it runs for *every* change, no matter which application, script or person made it, nobody can forget to call it.

## The syntax

```sql
CREATE TRIGGER trigger_name
{ BEFORE | AFTER | INSTEAD OF }
{ INSERT | UPDATE [OF column, ...] | DELETE }
ON table_name
FOR EACH ROW              -- optional in SQLite: every trigger is per-row
[ WHEN condition ]        -- only fire when this is true
BEGIN
  statement;
  statement;
END;

DROP TRIGGER [IF EXISTS] trigger_name;
```

Inside the trigger body and the WHEN clause, two pseudo-rows describe the change:

| | `OLD` | `NEW` |
|---|---|---|
| INSERT | — | the row being inserted |
| UPDATE | the row before the change | the row after the change |
| DELETE | the row being deleted | — |

BEFORE triggers run before the change is applied (good for validation); AFTER triggers run once it's applied (good for logging and follow-up changes).

> [!TIP]
> Triggers are part of the schema. If you re-run a snippet in this lesson, press **Reset** first — otherwise CREATE TRIGGER fails because the trigger already exists.

## An audit log

Customer service keeps asking "when did this order change status?" Let's record every change in a log table. The trigger fires after an UPDATE of `status`, but only when the value really changed:

```sql run
CREATE TABLE order_status_log (
  id         INTEGER PRIMARY KEY,
  order_id   INTEGER NOT NULL REFERENCES orders(id),
  old_status TEXT NOT NULL,
  new_status TEXT NOT NULL,
  changed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TRIGGER trg_orders_status_log
AFTER UPDATE OF status ON orders
FOR EACH ROW
WHEN OLD.status <> NEW.status
BEGIN
  INSERT INTO order_status_log (order_id, old_status, new_status)
  VALUES (NEW.id, OLD.status, NEW.status);
END;

UPDATE orders SET status = 'shipped'   WHERE status = 'pending';  -- 4 orders
UPDATE orders SET status = 'delivered' WHERE id = 151;
UPDATE orders SET employee_id = 3      WHERE id = 181;          -- not a status change

SELECT order_id, old_status, new_status, changed_at
FROM order_status_log
ORDER BY id;
```

Five log rows: the trigger fired once **per row** for the four pending orders, once for order 151, and not at all for the employee change. Two details did the filtering: `UPDATE OF status` ignores updates that don't mention `status`, and `WHEN OLD.status <> NEW.status` ignores updates that set it to the value it already had. Remove the WHEN line, press Reset and add `UPDATE orders SET status = status;` — every order gets logged as a "change".

## Enforcing a rule with RAISE

A BEFORE trigger can veto a change by calling `RAISE(ABORT, 'message')`. The statement is cancelled with that error message, and any rows it already changed are undone. Here the store refuses to sell more copies than are on the shelf:

```sql run expect-error
CREATE TRIGGER trg_order_items_check_stock
BEFORE INSERT ON order_items
FOR EACH ROW
WHEN NEW.quantity > (SELECT stock FROM books WHERE id = NEW.book_id)
BEGIN
  SELECT RAISE(ABORT, 'not enough stock for this book');
END;

-- Book 1 has 52 copies: accepted.
INSERT INTO order_items (order_id, book_id, quantity, unit_price) VALUES (151, 1, 2, 18.99);
-- Book 3 has 1 copy: rejected with our message.
INSERT INTO order_items (order_id, book_id, quantity, unit_price) VALUES (151, 3, 2, 16.99);
```

RAISE is a special function that can only be used inside a trigger, called through a SELECT. Its first argument decides how much is undone: `ABORT` undoes the current statement (an open transaction stays open), `ROLLBACK` rolls back the whole transaction, `FAIL` stops but keeps the rows the statement had already changed, and `IGNORE` silently skips just this row.

```exercise
c10-final-delivered
```

## Keeping a derived column in sync

Showing a book's review count means counting reviews on every page view. A popular alternative is to store the count on the book — *denormalising* — and let triggers keep it correct:

```sql run
ALTER TABLE books ADD COLUMN review_count INTEGER NOT NULL DEFAULT 0;
UPDATE books
SET review_count = (SELECT COUNT(*) FROM reviews r WHERE r.book_id = books.id);

CREATE TRIGGER trg_reviews_count_add AFTER INSERT ON reviews
BEGIN
  UPDATE books SET review_count = review_count + 1 WHERE id = NEW.book_id;
END;

CREATE TRIGGER trg_reviews_count_remove AFTER DELETE ON reviews
BEGIN
  UPDATE books SET review_count = review_count - 1 WHERE id = OLD.book_id;
END;

INSERT INTO reviews (book_id, customer_id, rating, created_at) VALUES (48, 9, 5, '2025-01-12');
DELETE FROM reviews WHERE id = 122;   -- a review of book 7

SELECT id, title, review_count,
       (SELECT COUNT(*) FROM reviews r WHERE r.book_id = books.id) AS actual_count
FROM books
WHERE id IN (7, 48);
```

The stored count matches the real count after both changes. Notice what it took: a one-off backfill, an INSERT trigger *and* a DELETE trigger. If reviews could also move between books (an UPDATE of `book_id`), you would need a third. Forgetting one of these is the classic way a derived column drifts out of sync.

```exercise
c10-stock-trigger
```

## INSTEAD OF triggers on views

Views that join tables are read-only: `UPDATE` on them fails with *cannot modify ... because it is a view*. An **INSTEAD OF** trigger tells the database what an update to the view should mean:

```sql run
CREATE VIEW book_catalog AS
SELECT b.id, b.title, a.name AS author, b.price
FROM books b
JOIN authors a ON a.id = b.author_id;

CREATE TRIGGER trg_book_catalog_price
INSTEAD OF UPDATE OF price ON book_catalog
BEGIN
  UPDATE books SET price = NEW.price WHERE id = OLD.id;
END;

UPDATE book_catalog SET price = 44.99
WHERE author = 'Priya Raman' AND price > 44.99;

SELECT id, title, author, price
FROM book_catalog
WHERE author = 'Priya Raman'
ORDER BY id;
```

*Indexes Explained* drops from 49.99 to 44.99 in `books`, and the view reflects it. INSTEAD OF triggers exist only on views, and they let a view act as a stable "public interface" while the tables behind it change.

## Stored procedures and functions

Server databases go further and let you store whole programs — with variables, loops and error handling — in the database, called by name. A **stored procedure** performs actions; a **stored function** returns a value and can be used inside queries. These examples are for reading only; they don't run in SQLite:

```sql
-- PostgreSQL (PL/pgSQL)
CREATE FUNCTION restock(p_book_id INT, p_qty INT) RETURNS INT
LANGUAGE plpgsql AS $$
BEGIN
  UPDATE books SET stock = stock + p_qty WHERE id = p_book_id;
  RETURN (SELECT stock FROM books WHERE id = p_book_id);
END;
$$;
SELECT restock(3, 20);

-- MySQL
DELIMITER //
CREATE PROCEDURE restock(IN p_book_id INT, IN p_qty INT)
BEGIN
  UPDATE books SET stock = stock + p_qty WHERE id = p_book_id;
END //
DELIMITER ;
CALL restock(3, 20);

-- SQL Server (T-SQL)
CREATE PROCEDURE dbo.restock @book_id INT, @qty INT
AS
BEGIN
  UPDATE books SET stock = stock + @qty WHERE id = @book_id;
END;
EXEC dbo.restock @book_id = 3, @qty = 20;
```

**SQLite has no stored procedures.** It's an embedded library running inside your application's process, so "logic in the database" and "logic in the application" are the same program. Instead, SQLite lets the host language register its own functions (in Python, `connection.create_function(...)`), which SQL can then call like built-ins.

> [!DIALECT]
> Triggers differ a lot between databases. **PostgreSQL** triggers call a separately defined trigger function and can fire once per row or once per statement. **MySQL** supports BEFORE and AFTER (no INSTEAD OF) and raises errors with `SIGNAL SQLSTATE '45000'`. **SQL Server** triggers fire once per *statement* and see all affected rows through the `inserted` and `deleted` pseudo-tables — code written as if a trigger sees one row is a classic SQL Server bug.

## Logic in the database or in the application?

Triggers and procedures are powerful, and easy to overuse.

**In favour:** rules are enforced for every client, including ad-hoc scripts and future applications; audit trails can't be bypassed; fewer round trips between application and database.

**Against:** the behaviour is invisible from the application code ("why did stock change?"); triggers make writes slower and can cascade into other triggers; procedural SQL is harder to version, test and debug than application code; and it ties you to one database's dialect.

A reasonable rule of thumb: put **data integrity** in the database (constraints first, triggers where constraints can't reach, audit logs) and keep **business workflows** — emails, pricing logic, multi-step processes — in the application.

> [!KEY]
> - A trigger runs automatically BEFORE, AFTER or INSTEAD OF an INSERT, UPDATE or DELETE, once per affected row in SQLite.
> - `OLD` and `NEW` hold the row before and after the change; `WHEN` and `UPDATE OF col` limit when it fires.
> - `RAISE(ABORT, 'msg')` in a BEFORE trigger rejects a change with a clear message.
> - Triggers can maintain audit logs and derived columns — cover every event (INSERT, UPDATE, DELETE) that affects the value.
> - INSTEAD OF triggers make views updatable. Stored procedures exist in PostgreSQL, MySQL and SQL Server, not SQLite.
> - Keep integrity rules in the database; keep business workflows in the application.
