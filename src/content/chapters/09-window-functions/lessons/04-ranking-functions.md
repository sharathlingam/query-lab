So far you've used ordinary aggregates — `SUM`, `AVG`, `COUNT` — as window functions. SQL also has a family of functions that exist **only** as window functions. They answer questions about a row's *position* among its neighbours:

- **Ranking**: what place is this book in its category? Which quartile is it in?
- **Offset**: what was last month's revenue? When was this customer's previous order?
- **Value**: what is the cheapest book in this book's category?

All of them require an OVER clause, and almost all of them need an ORDER BY inside it — "first", "previous" and "rank" mean nothing without an order.

## The family at a glance

```sql
ROW_NUMBER()               -- 1, 2, 3, 4 ... always unique
RANK()                     -- ties share a rank, then gaps: 1, 1, 3
DENSE_RANK()               -- ties share a rank, no gaps:   1, 1, 2
NTILE(n)                   -- split rows into n roughly equal buckets
PERCENT_RANK(), CUME_DIST() -- relative position from 0 to 1
LAG(expr, offset, default)  -- value from a row before this one
LEAD(expr, offset, default) -- value from a row after this one
FIRST_VALUE(expr), LAST_VALUE(expr), NTH_VALUE(expr, n)
```

## ROW_NUMBER, RANK and DENSE_RANK

The three ranking functions differ only in how they treat **ties**. The Databases category has two books at 49.99 and two at 39.99, which makes the differences easy to see:

```sql run
SELECT title,
       price,
       ROW_NUMBER() OVER (ORDER BY price DESC, title) AS row_num,
       RANK()       OVER (ORDER BY price DESC)        AS rnk,
       DENSE_RANK() OVER (ORDER BY price DESC)        AS dense_rnk
FROM books
WHERE category_id = 13
ORDER BY price DESC, title;
```

- **ROW_NUMBER** numbers rows 1 to 5, no matter what. Tied rows still get different numbers, so the ORDER BY needs a tie-breaker (`title` here) or the database may number the tied rows differently on another run.
- **RANK** gives tied rows the same rank and then *skips*: 1, 1, 3, 4, 4. It answers "how many books cost more than this one, plus one?" — like a race where two runners share gold and the next runner is third.
- **DENSE_RANK** gives tied rows the same rank with *no gaps*: 1, 1, 2, 3, 3. It answers "which price level is this?"

Pick by the question: a unique sequence (ROW_NUMBER), a competition-style position (RANK), or distinct levels such as "the second-highest price" (DENSE_RANK).

```exercise
c9-dense-price-rank
```

## Buckets and percentiles: NTILE, PERCENT_RANK, CUME_DIST

`NTILE(n)` deals rows into `n` buckets of (nearly) equal size, in order. `PERCENT_RANK()` and `CUME_DIST()` place each row on a 0–1 scale:

```sql run
SELECT title,
       price,
       NTILE(4) OVER (ORDER BY price DESC, id)       AS quartile,
       ROUND(PERCENT_RANK() OVER (ORDER BY price), 2) AS pct_rank,
       ROUND(CUME_DIST()    OVER (ORDER BY price), 2) AS cume_dist
FROM books
WHERE category_id IN (12, 15)
ORDER BY price DESC, id;
```

- Ten rows don't split evenly into four, so NTILE gives the extra rows to the first buckets: 3, 3, 2, 2. NTILE splits by **row count**, not by value, so the three books at 44.99 land in two different quartiles. If equal prices must share a bucket, NTILE is the wrong tool.
- `PERCENT_RANK` is `(rank − 1) / (rows − 1)`: the cheapest book is 0, the most expensive 1.
- `CUME_DIST` is the fraction of rows with a value **less than or equal to** this one: 0.5 for the 39.99 books means half the books cost 39.99 or less.

## Looking backwards and forwards: LAG and LEAD

`LAG(expr)` returns `expr` from the previous row in the window's order; `LEAD(expr)` from the next. Both take an optional **offset** (how many rows back or ahead; default 1) and a **default** returned when that row doesn't exist (default NULL).

```sql run
WITH monthly AS (
  SELECT strftime('%Y-%m', o.order_date) AS month,
         SUM(oi.quantity * oi.unit_price) AS revenue
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.id
  WHERE o.status <> 'cancelled'
  GROUP BY month
)
SELECT month,
       ROUND(revenue, 2)                                       AS revenue,
       ROUND(LAG(revenue) OVER (ORDER BY month), 2)            AS prev_month,
       ROUND(revenue - LAG(revenue) OVER (ORDER BY month), 2)  AS change,
       ROUND(LAG(revenue, 12) OVER (ORDER BY month), 2)        AS a_year_ago,
       ROUND(LEAD(revenue) OVER (ORDER BY month), 2)           AS next_month
FROM monthly
ORDER BY month;
```

The first month has no previous month, so `prev_month` and `change` are NULL. `LAG(revenue, 12)` reaches back twelve rows — the same month last year — so it is NULL throughout 2023. Change the `change` expression to use `LAG(revenue, 1, 0)` and January 2023 shows its full revenue as the change instead of NULL. Whether 0 or NULL is right depends on the question; NULL ("unknown") is usually the honest answer.

> [!WARNING]
> LAG and LEAD count **rows**, not calendar time. `LAG(revenue, 12)` means "the same month last year" only if every month has a row. If a month had no orders, its row would be missing and every comparison after it would be off by one. Build a complete calendar first (a recursive CTE works well) when gaps are possible.

```exercise
c9-days-between-orders
```

## FIRST_VALUE, LAST_VALUE and NTH_VALUE

These return a value from a specific row of the window: the first, the last or the *n*-th. Here are the cheapest, the most expensive and the second-cheapest title in two categories:

```sql run
SELECT c.name AS category,
       b.title,
       b.price,
       FIRST_VALUE(b.title) OVER (PARTITION BY c.id ORDER BY b.price, b.title) AS cheapest,
       LAST_VALUE(b.title)  OVER (PARTITION BY c.id ORDER BY b.price, b.title) AS last_value_default,
       LAST_VALUE(b.title)  OVER (PARTITION BY c.id ORDER BY b.price, b.title
                                  ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING) AS priciest,
       NTH_VALUE(b.title, 2) OVER (PARTITION BY c.id ORDER BY b.price, b.title
                                  ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING) AS second_cheapest
FROM books b
JOIN categories c ON c.id = b.category_id
WHERE c.id IN (4, 8)
ORDER BY category, b.price, b.title;
```

Look at `last_value_default`: it just repeats each row's own title. Remember the default frame from the last lesson — with ORDER BY, the window ends **at the current row**, so the "last" row of the window is always the current row. To see the whole partition you must widen the frame to `UNBOUNDED FOLLOWING`, as the `priciest` column does. The same applies to NTH_VALUE: with the default frame, the first row of each partition hasn't "reached" row 2 yet and would get NULL.

> [!TIP]
> To avoid the frame entirely, flip the order: `FIRST_VALUE(title) OVER (PARTITION BY ... ORDER BY price DESC, title)` is the most expensive title, and FIRST_VALUE always works with the default frame.

## Top N per group

"The two newest books in each category" can't be done with LIMIT, which applies to the whole result. Number the rows inside each partition with ROW_NUMBER, then keep the first N in an outer query:

```sql run
WITH ranked AS (
  SELECT c.name AS category,
         b.title,
         b.published_date,
         ROW_NUMBER() OVER (PARTITION BY b.category_id
                            ORDER BY b.published_date DESC, b.id) AS rn
  FROM books b
  JOIN categories c ON c.id = b.category_id
)
SELECT category, rn, title, published_date
FROM ranked
WHERE rn <= 2
ORDER BY category, rn;
```

Use ROW_NUMBER for "exactly N rows per group" and give it a tie-breaker. If ties should *all* be included ("everyone tied for second place"), filter on RANK or DENSE_RANK instead and accept that some groups return more than N rows.

## Naming a window with WINDOW

When several functions share the same OVER clause, repeating it is noisy and error-prone. The WINDOW clause, written after HAVING and before ORDER BY, names a window once; you can even build one named window on another:

```sql run
SELECT title,
       price,
       RANK()               OVER by_price AS price_rank,
       ROUND(AVG(price)     OVER by_cat, 2) AS category_avg,
       COUNT(*) OVER (by_cat ORDER BY price DESC) AS at_least_this_price
FROM books
WHERE category_id = 13
WINDOW by_cat   AS (PARTITION BY category_id),
       by_price AS (by_cat ORDER BY price DESC)
ORDER BY price DESC, title;
```

Note the syntax: `OVER by_price` without parentheses uses the named window as-is; `OVER (by_cat ORDER BY ...)` extends it.

> [!DIALECT]
> All of these functions exist in PostgreSQL, Oracle and MySQL 8+. SQL Server has every one except `NTH_VALUE`, and only gained the named WINDOW clause in SQL Server 2022. Oracle and Snowflake can skip NULLs with `LAG(x) IGNORE NULLS`; SQLite and MySQL can't.

> [!KEY]
> - ROW_NUMBER is always unique (needs a tie-breaker); RANK shares ranks and leaves gaps; DENSE_RANK shares ranks without gaps.
> - NTILE(n) splits by row count; PERCENT_RANK and CUME_DIST give a 0–1 position.
> - LAG/LEAD read earlier/later rows: `LAG(expr, offset, default)`. They count rows, not dates.
> - LAST_VALUE and NTH_VALUE need `ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING` to see the whole partition.
> - Top N per group: ROW_NUMBER in a CTE, then `WHERE rn <= N`.
> - The WINDOW clause names a window once so several functions can share it.
