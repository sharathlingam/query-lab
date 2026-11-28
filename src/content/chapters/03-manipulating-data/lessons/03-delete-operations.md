Sooner or later data has to go: a spam review, a test order, an account the customer asked you to close. `DELETE` removes whole rows from a table. It is the shortest of the data-changing statements and the one with the least forgiving mistakes — a deleted row is simply gone, unless you are inside a transaction you can still roll back.

The mental model is the same as for `UPDATE`: **find** rows with `WHERE`, then act on them. The difference is that the action is final, and that other tables may depend on the rows you are removing.

## The shape of a DELETE

```sql
DELETE FROM table_name
WHERE condition;
```

There is no column list: `DELETE` always removes entire rows. To clear a single value, use `UPDATE ... SET col = NULL` instead.

## Deleting specific rows

A moderator has flagged three reviews as spam. Their ids are known, so `IN` with a list does the job. `RETURNING` hands back the rows that were removed, which makes a useful audit trail:

```sql run
DELETE FROM reviews
WHERE id IN (4, 8, 15)
RETURNING id, book_id, customer_id, rating;
```

Run it a second time without resetting: the result is empty and the chip says 0 rows affected. Deleting rows that are already gone is not an error — it just matches nothing. That is worth remembering when a script "succeeds" but nothing changed: check your `WHERE`.

As with `UPDATE`, preview first. `SELECT * FROM reviews WHERE id IN (4, 8, 15);` shows exactly the rows the `DELETE` would remove.

> [!WARNING]
> `DELETE FROM reviews;` — no `WHERE` — removes **every row** in the table. There is no confirmation prompt. Preview with `SELECT`, and for anything risky run `BEGIN;` first so a `ROLLBACK;` can save you.

```exercise
c3-moderate-reviews
```

## Deleting with a list from another table

Often the rows to delete are identified by a condition in a different table: "delete the reviews of every book that is out of stock". The `reviews` table only knows `book_id`; the stock lives in `books`. A small query in parentheses can produce the list of ids:

```sql run
DELETE FROM reviews
WHERE book_id IN (SELECT id FROM books WHERE stock = 0)
RETURNING id, book_id, rating;
```

The inner `SELECT` returns the ids of the five out-of-stock books, and the outer `WHERE` keeps reviews whose `book_id` is in that list. This is a **subquery**; Chapter 8 covers them properly, but the "list of ids" form is the one you will reach for most in deletes. To preview it, run the inner query on its own first.

## Foreign keys protect related rows

Every book points at its author through `books.author_id`. If you could delete an author who still has books, those books would point at nothing — so-called *orphans*. The foreign key forbids it:

```sql run expect-error
DELETE FROM authors WHERE id = 24;   -- Leo Fontaine: no books, so this works
DELETE FROM authors WHERE id = 13;   -- Grace Holloway: has 3 books, so this fails
```

The first statement succeeds (see the chip: 1 row affected). The second stops with *FOREIGN KEY constraint failed*. The database is protecting you: whatever you meant to do with Grace Holloway's books, deleting her and leaving them dangling is not it.

### Children first, then the parent

When you really do want to remove a row *and* everything that depends on it, delete in dependency order: the rows that point (children) before the row they point at (parent). Order 3 was cancelled and should disappear completely, including its line items:

```sql run
DELETE FROM order_items WHERE order_id = 3;   -- children first
DELETE FROM orders WHERE id = 3;              -- then the parent

SELECT count(*) AS order_3_rows_left FROM orders WHERE id = 3;
```

Swap the two `DELETE` lines and run again after **Reset**: the first statement now fails with the foreign-key error, because order 3 still has line items pointing at it. Run the deletes together inside `BEGIN` … `COMMIT` on a real system, so that a failure halfway through can't leave a parent without its children deleted, or vice versa.

> [!NOTE]
> Tables can also be designed so that deleting a parent automatically deletes its children (`ON DELETE CASCADE`) or clears their reference (`ON DELETE SET NULL`). The bookstore's foreign keys use neither, which is the default: deleting a referenced row is blocked. Automatic cascades are convenient but make a single `DELETE` capable of removing far more than you see — teams choose them deliberately.

```exercise
c3-purge-cancelled
```

## Soft deletes: hide instead of destroy

Many production systems rarely run `DELETE` on important tables at all. Instead they add a column such as `deleted_at` (or `is_deleted`) and "delete" a row by stamping it:

```sql run db=empty
CREATE TABLE members (
  id         INTEGER PRIMARY KEY,
  name       TEXT NOT NULL,
  deleted_at TEXT              -- NULL means the member is active
);
INSERT INTO members (name) VALUES ('Ana'), ('Ben'), ('Chen');

-- "Delete" Ben by marking the row, not removing it
UPDATE members SET deleted_at = CURRENT_TIMESTAMP WHERE id = 2;

-- Normal queries show only active members
SELECT id, name FROM members WHERE deleted_at IS NULL;
```

Why teams do this:

- **Undo is easy**: set `deleted_at` back to `NULL`.
- **History survives**: old orders still point at a real customer row, so reports and invoices keep working.
- **Audit**: you know *when* something was deleted.

The cost is discipline. Every query must remember `WHERE deleted_at IS NULL`, unique rules get awkward (a "deleted" email still occupies its unique slot), and data protection laws may require that personal data is *really* erased on request. Soft deletes are a design choice, not a free lunch — many teams combine them with a scheduled job that hard-deletes rows after a retention period.

## DELETE, DROP and TRUNCATE

Three commands sound alike but do very different things:

| Command | Removes | Table still exists? |
|---|---|---|
| `DELETE FROM t WHERE ...` | The matching rows | Yes |
| `DELETE FROM t` | All rows | Yes, empty |
| `DROP TABLE t` | All rows **and** the table's definition | No |
| `TRUNCATE TABLE t` | All rows, quickly | Yes, empty — but not available in SQLite |

`DROP` and `TRUNCATE` are covered in the next chapter, alongside the rest of the statements that change table structure.

> [!DIALECT]
> **PostgreSQL** supports `DELETE ... RETURNING` and `DELETE ... USING other_table` for multi-table conditions. **SQL Server** uses `OUTPUT deleted.*` instead of `RETURNING`. **MySQL** has no `RETURNING`, and refuses a subquery that reads from the same table you are deleting from. All three offer `TRUNCATE TABLE` for emptying a table fast; SQLite has no `TRUNCATE`, and instead optimises a plain `DELETE FROM t` (no `WHERE`) to clear the table in one go when it can.

> [!KEY]
> - `DELETE FROM t WHERE condition;` removes whole rows; without `WHERE` it removes all of them.
> - Preview with `SELECT`, use `RETURNING` for a record of what was removed, and `BEGIN`/`ROLLBACK` for safety.
> - `WHERE id IN (SELECT ...)` deletes rows identified by another table.
> - Foreign keys block deleting rows that others still reference: delete children first, then the parent.
> - Soft deletes (`deleted_at`) hide rows instead of destroying them — easy undo, but every query must filter them out.
