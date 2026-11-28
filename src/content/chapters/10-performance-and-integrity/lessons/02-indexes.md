Finding a name in a phone book is fast because the entries are **sorted**: you open near the middle, see you've gone too far, flip back, and after a handful of steps you're on the right page. Finding everyone who lives on Elm Street in the same book means reading every entry, because the book isn't sorted by street.

A database **index** is that sorted order, kept as a separate structure next to the table. It stores the indexed column's values in order, each paired with a pointer to its row. Looking a value up takes a few steps instead of a full read of the table.

## The B-tree, briefly

SQLite (like most databases) stores indexes as **B-trees**: a shallow tree of pages, each holding many sorted keys. A lookup starts at the root page, which says which branch page holds the range you want; that page points to a leaf page holding the actual entries. Because each page holds hundreds of keys, even a table of millions of rows is only three or four levels deep. That's the whole trick: **a handful of page reads instead of millions of row reads**.

The leaf entries are in sorted order, so an index also helps with range conditions (`price BETWEEN 20 AND 30`) and with ORDER BY on the indexed column — the rows can simply be read in index order.

## The syntax

```sql
CREATE [UNIQUE] INDEX [IF NOT EXISTS] index_name
ON table_name (column1 [DESC], column2, ...)
[WHERE condition];          -- a partial index

DROP INDEX [IF EXISTS] index_name;
```

Index names are global in a database, so a convention such as `idx_<table>_<columns>` keeps them unique and readable. You never mention an index in a SELECT; the planner decides whether to use it. The table and its data are unaffected.

## Composite indexes and the leftmost prefix

An index can cover several columns. It's then sorted by the first column, ties broken by the second, and so on — exactly like a phone book sorted by last name, then first name. That ordering decides which queries it can help:

```sql run
CREATE INDEX IF NOT EXISTS idx_books_cat_price ON books(category_id, price);

EXPLAIN QUERY PLAN
SELECT title, price
FROM books
WHERE category_id = 12 AND price > 40;

-- Now replace the WHERE clause with each of these in turn:
--   WHERE category_id = 12
--   WHERE price > 40
```

- `category_id = 12 AND price > 40` → `SEARCH ... (category_id=? AND price>?)`: jump to category 12, then to the first price above 40, and read forward. Both columns are used.
- `category_id = 12` alone → still a SEARCH. A prefix of the index is enough, just as you can find every "Garcia" in the phone book.
- `price > 40` alone → `SCAN books`. The prices are sorted only *within* each category, so there is no single place to start — like hunting for every "Emma" in a book sorted by surname.

This is the **leftmost-prefix rule**: a composite index helps queries that constrain its columns from the left, without gaps. Put the columns you test with `=` first and the column you test with a range (`>`, `BETWEEN`) or sort by last.

### Covering indexes and free sorting

The same index can also make sorting disappear, and sometimes skip the table altogether:

```sql run
CREATE INDEX IF NOT EXISTS idx_books_cat_price ON books(category_id, price);

EXPLAIN QUERY PLAN
SELECT category_id, price
FROM books
WHERE category_id = 12
ORDER BY price;

-- Try selecting title as well, then try ORDER BY title.
```

Two things to notice. No `USE TEMP B-TREE FOR ORDER BY`: within category 12 the index is already in price order. And the plan says **COVERING INDEX**: every column the query needs (`category_id`, `price`) is in the index, so SQLite never reads the table. Add `title` to the SELECT and the plan drops "COVERING" — each row now has to be fetched. Order by `title` and the temporary B-tree comes back.

> [!TIP]
> This is one concrete reason to avoid `SELECT *` in hot queries: asking for columns you don't need can turn a covering-index lookup into one table read per row.

```exercise
c10-composite-index
```

## UNIQUE indexes enforce rules

A UNIQUE index makes duplicate keys impossible, which turns it into a constraint. The bookstore's rule is one review per customer per book — so enforce it:

```sql run expect-error
CREATE UNIQUE INDEX IF NOT EXISTS idx_reviews_book_customer
  ON reviews(book_id, customer_id);

-- Customer 2 has already reviewed book 7:
INSERT INTO reviews (book_id, customer_id, rating, created_at)
VALUES (7, 2, 4, '2025-01-05');
```

The insert fails with *UNIQUE constraint failed*. Creating the index would also have failed if duplicates already existed, so check first with a `GROUP BY ... HAVING COUNT(*) > 1` query. A UNIQUE constraint in CREATE TABLE is implemented the same way — that's where the `sqlite_autoindex_...` indexes from the previous lesson come from. Note that NULLs don't count as duplicates, so several rows may have a NULL key.

## Partial indexes

Sometimes you only ever search a small slice of a table. The warehouse dashboard lists **pending** orders by date — 4 of 220 rows. A **partial index** includes only the rows matching its WHERE clause:

```sql run
CREATE INDEX IF NOT EXISTS idx_orders_pending
  ON orders(order_date)
  WHERE status = 'pending';

EXPLAIN QUERY PLAN
SELECT id, order_date
FROM orders
WHERE status = 'pending'
ORDER BY order_date;

-- Change 'pending' to 'shipped' in the query and run again.
```

The plan says `SCAN orders USING COVERING INDEX idx_orders_pending`. It is a scan, but of an index that holds only the four pending orders, already in date order — no table read, no sort. The planner only uses a partial index when it can prove the query's WHERE implies the index's WHERE; ask for shipped orders and you're back to a SCAN plus a sort. The payoff is an index that is tiny and cheap to maintain: delivered orders never touch it.

```exercise
c10-partial-index
```

## Expression indexes

An index on `email` doesn't help `WHERE lower(email) = ...`, because the index holds the original values, not the lowercased ones. You can index the expression itself:

```sql run
-- Run once, then uncomment the next line and run again.
-- CREATE INDEX IF NOT EXISTS idx_customers_email_lower ON customers(lower(email));
EXPLAIN QUERY PLAN
SELECT id, first_name
FROM customers
WHERE lower(email) = 'nina.jensen@example.com';
```

With the expression index the plan becomes `SEARCH customers USING INDEX idx_customers_email_lower (<expr>=?)`. The query must use the **same expression** the index was built on: `upper(email) = ...` still scans.

## What indexes cost

Indexes aren't free, which is why you don't simply index every column:

- **Slower writes.** Every INSERT and DELETE must update every index on the table, and an UPDATE must update each index that contains a changed column. Five indexes means roughly five extra B-tree writes per row.
- **Space.** Each index stores a copy of its columns plus a row pointer.
- **More choices for the planner**, occasionally a wrong one.

So index with intent. Skip it when:

- **The table is tiny.** Scanning 8 publishers is as fast as any lookup.
- **The column has low selectivity.** `orders.status` has four values and 83% of rows are `delivered`; an index on it can't narrow a search for delivered orders much. (A *partial* index on a rare value is the exception, as you saw.)
- **Nobody filters, joins or sorts on it.** An index helps reads only through WHERE, JOIN ... ON and ORDER BY / GROUP BY.

## Index your foreign keys

Neither SQLite nor PostgreSQL creates an index on a foreign-key column automatically. The parent side (`customers.id`) is a primary key, so it's indexed, but the child side (`orders.customer_id`) isn't. That hurts in two places: joins that start from the parent ("all orders for these customers"), as you saw in the last lesson's join plan, and deleting or updating a parent row, when the database must check the child table for rows that still reference it — a full scan of `orders` for every customer you delete. Indexing foreign-key columns is one of the safest defaults in schema design.

> [!DIALECT]
> **MySQL (InnoDB)** creates an index on a foreign-key column automatically if none exists, and has no partial indexes; expression indexes ("functional key parts") arrived in 8.0.13. **SQL Server** calls partial indexes *filtered indexes*. **PostgreSQL** and **SQL Server** can add non-key columns to an index with `INCLUDE (...)` to make it covering without changing its sort order, and PostgreSQL's `CREATE INDEX CONCURRENTLY` builds an index without blocking writes to a busy table.

> [!PERF]
> Building an index on a large table reads and sorts the whole table, and in many databases blocks writes while it runs. On production systems, create big indexes during quiet periods (or with an online option), and check with EXPLAIN that the planner actually uses them — an unused index is pure cost.

> [!KEY]
> - An index is a sorted copy of some columns (a B-tree) that turns a full SCAN into a few-step SEARCH, and can deliver rows already sorted.
> - Composite indexes follow the **leftmost-prefix rule**: equality columns first, range or sort column last.
> - A **covering** index contains every column a query needs, so the table isn't read.
> - UNIQUE indexes enforce rules; partial indexes (`WHERE ...`) index a slice; expression indexes support `lower(email)`-style lookups.
> - Every index slows writes and uses space — skip tiny tables and low-selectivity columns, but do index foreign keys.
