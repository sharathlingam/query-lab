Most slow queries aren't slow because the database is weak. They're slow because the query asks for more work than necessary — reading every row when a few would do, producing rows only to throw them away, or making the application call the database a thousand times. This lesson is a practical checklist of the habits that prevent that.

The first item overrides all the others: **measure before you change anything**. Find the query that is actually slow (most databases can log slow queries), look at its plan with EXPLAIN QUERY PLAN, change one thing, and look again. Optimising a query that runs once a day in 20 ms is wasted effort.

## 1. Ask only for what you need

Every extra column is data to read, copy and send over the network, and — as you saw in the Indexes lesson — one unneeded column can turn a covering-index lookup into a table read per row. `SELECT *` is fine for exploring; in application code, list the columns. The same goes for rows: filter in SQL with WHERE rather than fetching everything and filtering in application code.

## 2. Write sargable predicates

A condition is **sargable** (from "Search ARGument ABLE") when the database can use an index to satisfy it. The rule of thumb: **leave the indexed column bare** on one side of the comparison. As soon as you wrap the column in a function or arithmetic, the index — which stores the raw values — can't be searched.

```sql run
CREATE INDEX IF NOT EXISTS idx_orders_date ON orders(order_date);

EXPLAIN QUERY PLAN
SELECT id, customer_id, order_date
FROM orders
WHERE strftime('%Y', order_date) = '2024';

-- Now replace the WHERE clause with the sargable version:
--   WHERE order_date >= '2024-01-01' AND order_date < '2025-01-01'
```

Both versions return the same 117 orders. The first is `SCAN orders`: SQLite must compute `strftime` for every row to find out which ones match. The second is `SEARCH orders USING INDEX idx_orders_date (order_date>? AND order_date<?)`: jump to the first 2024 date and read until the first 2025 date.

The same idea applies everywhere:

| Not sargable | Sargable rewrite |
|---|---|
| `WHERE strftime('%Y', order_date) = '2024'` | `WHERE order_date >= '2024-01-01' AND order_date < '2025-01-01'` |
| `WHERE price * 1.2 > 30` | `WHERE price > 25` |
| `WHERE date(order_date) = '2024-03-05'` | `WHERE order_date = '2024-03-05'` (already a date) |
| `WHERE lower(email) = ?` | an expression index on `lower(email)`, or store emails lowercased |

> [!TIP]
> The half-open range `>= start AND < next_start` is the safest way to select a period. It works whether the column holds dates or full timestamps, and never double-counts the boundary.

## 3. Beware the leading wildcard

`LIKE 'The%'` asks for titles that *start* with "The" — a contiguous slice of a sorted index. `LIKE '%Ledger'` asks for titles that *end* with "Ledger", which could be anywhere in sorted order, so no index can narrow it down.

```sql run
CREATE INDEX IF NOT EXISTS idx_books_title_nocase ON books(title COLLATE NOCASE);

EXPLAIN QUERY PLAN
SELECT id, title
FROM books
WHERE title LIKE 'the%';

-- Try LIKE '%ledger' instead.
```

The prefix search becomes a SEARCH with a range (`title>? AND title<?`). The suffix search falls back to scanning the whole index. For "contains" searches over large amounts of text, databases provide full-text search engines instead (PostgreSQL's `tsvector`, MySQL's FULLTEXT indexes, SQLite's FTS5 extension where it is compiled in).

> [!WARNING]
> In SQLite, LIKE is case-insensitive, so it can only use an index declared `COLLATE NOCASE` (as above). With an ordinary index on `title`, even `LIKE 'The%'` scans. Other databases have their own rules — PostgreSQL, for example, needs a `text_pattern_ops` index for LIKE prefixes under most locales.

## 4. EXISTS, IN or JOIN?

"Which customers ordered in November 2024?" can be written three ways, and they don't all mean the same thing:

```sql run
SELECT c.id, c.first_name, c.last_name
FROM customers c
JOIN orders o ON o.customer_id = c.id
WHERE o.order_date BETWEEN '2024-11-01' AND '2024-11-30'
ORDER BY c.id;

-- Now try the EXISTS version:
-- SELECT c.id, c.first_name, c.last_name
-- FROM customers c
-- WHERE EXISTS (SELECT 1 FROM orders o
--               WHERE o.customer_id = c.id
--                 AND o.order_date BETWEEN '2024-11-01' AND '2024-11-30')
-- ORDER BY c.id;
```

The JOIN returns 14 rows for 10 customers, because a customer with two November orders appears twice. Patching it with DISTINCT works, but makes the database produce duplicates only to sort them away again. EXISTS asks the question you actually meant — "is there at least one?" — and can stop at the first matching order.

- Use **JOIN** when you need columns from both tables.
- Use **EXISTS / IN** to filter by the existence of related rows. Modern planners usually run `IN (subquery)` and `EXISTS` equally well; pick whichever reads better.
- Prefer **NOT EXISTS** over `NOT IN` for "has no related rows": if the subquery returns a single NULL, `NOT IN` returns no rows at all.

## 5. Aggregate before you join (avoid fan-out)

Joining one customer to their orders *and* their reviews in the same query multiplies the rows: 8 orders × 4 reviews = 32 combined rows, and every COUNT or SUM over them is inflated.

```sql run
SELECT c.id, c.first_name,
       COUNT(o.id) AS orders,
       COUNT(r.id) AS reviews
FROM customers c
LEFT JOIN orders  o ON o.customer_id = c.id
LEFT JOIN reviews r ON r.customer_id = c.id
WHERE c.city = 'Austin'
GROUP BY c.id
ORDER BY c.id;
```

Sara (customer 35) appears to have 180 orders and 180 reviews; she has 18 and 10. The fix is to aggregate each child table **separately** and join the small results:

```sql
SELECT c.id, c.first_name,
       COALESCE(o.n, 0) AS orders,
       COALESCE(r.n, 0) AS reviews
FROM customers c
LEFT JOIN (SELECT customer_id, COUNT(*) AS n FROM orders  GROUP BY customer_id) o
       ON o.customer_id = c.id
LEFT JOIN (SELECT customer_id, COUNT(*) AS n FROM reviews GROUP BY customer_id) r
       ON r.customer_id = c.id
WHERE c.city = 'Austin'
ORDER BY c.id;
```

This is both correct and cheaper: the intermediate result has one row per customer instead of one per order-review combination. `COUNT(DISTINCT o.id)` would also fix the counts, but not a SUM — and it still builds the multiplied rows first.

```exercise
c10-no-fanout
```

## 6. Don't make N+1 round trips

A classic application bug: load a page of 50 customers with one query, then loop over them and run one more query *per customer* to fetch their orders. That's 51 round trips to the database, and each has network and parsing overhead that dwarfs the actual work. It's called the **N+1 query problem**, and ORMs make it easy to write by accident ("lazy loading"). The fix is to fetch related data in bulk: one query with a JOIN or GROUP BY, or one query with `WHERE customer_id IN (...)` for the whole page.

## 7. Paginate with keysets, not big offsets

`LIMIT 20 OFFSET 10000` looks cheap, but the database must produce and discard 10,000 rows to find the 20 you want, and the cost grows with every page. Worse, if rows are inserted while someone is paging, items shift and appear twice or get skipped.

**Keyset pagination** remembers where the last page ended and asks for rows after it. Sorting by `price` alone isn't unique, so the key is `(price, id)`:

```sql run
-- The previous page ended with The Ember Crown: price 14.99, id 13
SELECT id, title, price
FROM books
WHERE price > 14.99
   OR (price = 14.99 AND id > 13)
ORDER BY price, id
LIMIT 5;
```

With an index on `(price, id)` this becomes a SEARCH that starts exactly at the right place, however deep the page. SQLite and PostgreSQL also accept the row-value form `WHERE (price, id) > (14.99, 13)`. The trade-off: you can offer "next" and "previous", but not "jump to page 500".

```exercise
c10-keyset-page
```

## 8. Denormalise or pre-aggregate when reads dominate

If a dashboard recomputes revenue per category from 10 million order lines on every page view, no index will make it instant. When the same expensive summary is read far more often than the data changes, store the summary: a `daily_sales` table refreshed by a scheduled job, or a column such as `review_count` kept current by triggers (previous lesson). You trade extra storage and write work, plus the risk of the summary drifting, for fast reads. Normalise by default; denormalise deliberately, for a measured problem.

> [!DIALECT]
> PostgreSQL has **materialized views** (`CREATE MATERIALIZED VIEW ...` plus `REFRESH MATERIALIZED VIEW`), SQL Server has **indexed views** that stay current automatically, and Oracle has materialized views with automatic refresh. MySQL and SQLite have neither; use a summary table.

> [!KEY]
> - Measure first: find the slow query and read its plan before and after each change.
> - Select only the columns and rows you need.
> - Keep indexed columns bare in WHERE (sargable): use ranges instead of functions on the column.
> - `LIKE 'abc%'` can use an index; `LIKE '%abc'` can't.
> - Use EXISTS for "has related rows"; aggregate child tables separately to avoid fan-out.
> - Avoid N+1 round trips; paginate with keysets instead of large OFFSETs; pre-aggregate only for proven hot spots.
