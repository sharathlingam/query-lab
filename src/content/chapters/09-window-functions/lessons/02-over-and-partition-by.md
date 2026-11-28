Comparing every book with the store-wide average price isn't very fair. A $54.99 programming book looks "expensive" next to $9.99 children's picture books, but it may be cheap for a programming book. The useful comparison is *within its own category*.

That is what PARTITION BY gives you. It splits the rows into groups — partitions — and the window function runs **separately inside each one**. It's the same idea as GROUP BY, with one crucial difference: the rows are not collapsed. Every book is still there, and each one carries the figure for *its own* group.

Think of a school report: each student's mark, and next to it the average mark *of their class*, not of the whole school.

## The syntax

```sql
function_name(arguments) OVER (PARTITION BY column_or_expression, ...)
```

- Rows with equal values in the PARTITION BY expressions land in the same partition.
- The function is computed once per partition, and the result is written onto every row of that partition.
- Leave PARTITION BY out and the whole result is one partition — the `OVER ()` you used in the previous lesson.

## Detail rows next to their group's figure

Here are the Programming and Databases books, each with its category's average price and its distance from that average:

```sql run
SELECT c.name AS category,
       b.title,
       b.price,
       ROUND(AVG(b.price) OVER (PARTITION BY b.category_id), 2) AS category_avg,
       ROUND(b.price - AVG(b.price) OVER (PARTITION BY b.category_id), 2) AS vs_category
FROM books b
JOIN categories c ON c.id = b.category_id
WHERE b.category_id IN (12, 13)
ORDER BY category, vs_category DESC, b.title;
```

The two categories get different averages (44.16 and 44.99), and `vs_category` is measured against the right one. *Rust for the Curious* at 44.99 is slightly above average for Programming but would be exactly average in Databases. Remove the `WHERE` line and run again: every category now gets its own average.

The visualiser below shows rows being split into partitions and which rows each calculation looks at. Notice that however the rows are partitioned, the number of rows never changes.

```widget
window-frame
```

## Several windows in one query

Each window function has its own OVER clause, so one query can look at the same row through several different lenses at once:

```sql run
WITH counted AS (
  SELECT title,
         author_id,
         category_id,
         price,
         COUNT(*)   OVER (PARTITION BY author_id)   AS books_by_author,
         COUNT(*)   OVER (PARTITION BY category_id) AS books_in_category,
         MAX(price) OVER (PARTITION BY category_id) AS category_top_price
  FROM books
)
SELECT *
FROM counted
WHERE author_id IN (3, 18)
ORDER BY author_id, title;
```

Priya Raman (author 3) and Arjun Mehta (author 18) have written four books each, spread over three categories. On each row you see how many books the author wrote, how big the book's category is, and the top price in that category.

Notice the CTE. If the `WHERE author_id IN (3, 18)` were inside the same query as the windows, the windows would only see those eight books, and `books_in_category` would count just this author pair's books. Computing the windows first and filtering afterwards keeps the counts honest — the logical-order rule from the last lesson, used deliberately.

You can partition by more than one column (`PARTITION BY author_id, category_id`) or by any expression, such as `PARTITION BY strftime('%Y', order_date)` to group orders by year.

```exercise
c9-price-vs-category
```

## Windows over grouped data

Window functions run **after** GROUP BY. That means you can aggregate first and then apply a window to the grouped rows — the standard way to compute "each group's share of the total".

Here are orders counted by year and status, with each status's share of that year's orders:

```sql run
SELECT strftime('%Y', order_date) AS year,
       status,
       COUNT(*) AS orders,
       SUM(COUNT(*)) OVER (PARTITION BY strftime('%Y', order_date)) AS year_total,
       ROUND(100.0 * COUNT(*)
             / SUM(COUNT(*)) OVER (PARTITION BY strftime('%Y', order_date)), 1) AS pct_of_year
FROM orders
GROUP BY year, status
ORDER BY year, orders DESC;
```

`SUM(COUNT(*)) OVER (...)` looks odd at first, so read it from the inside out:

1. GROUP BY makes one row per (year, status), and `COUNT(*)` is the number of orders in that group.
2. The window then runs over *those grouped rows*. `SUM(...) OVER (PARTITION BY year)` adds up the group counts within each year.

So in 2024, 12 of 117 orders were cancelled — about 10%, down from 13.6% in 2023.

If the nested aggregate feels too clever, the same thing reads well as two steps: GROUP BY in a CTE, then window over the CTE.

```sql run
WITH category_revenue AS (
  SELECT c.name AS category,
         SUM(oi.quantity * oi.unit_price) AS revenue
  FROM order_items oi
  JOIN orders o     ON o.id = oi.order_id
  JOIN books b      ON b.id = oi.book_id
  JOIN categories c ON c.id = b.category_id
  WHERE o.status <> 'cancelled'
  GROUP BY c.name
)
SELECT category,
       ROUND(revenue, 2) AS revenue,
       ROUND(SUM(revenue) OVER (), 2) AS store_revenue,
       ROUND(100.0 * revenue / SUM(revenue) OVER (), 1) AS pct_of_store
FROM category_revenue
ORDER BY revenue DESC;
```

Three technical categories bring in almost 60% of the revenue. Both styles produce identical results; pick whichever you can read back in six months.

> [!WARNING]
> In a grouped query, a window function sees **one row per group**, so it can only use grouped columns and aggregates. `SUM(COUNT(*)) OVER ()` is right; `AVG(price) OVER ()` in a query grouped by category is not — `price` isn't a grouped column. PostgreSQL rejects it with an error, but SQLite silently picks *one arbitrary book's price per group* and averages those, giving a plausible-looking wrong number. If you mean "the average of the group averages", write `AVG(AVG(price)) OVER ()`.

```exercise
c9-category-revenue-share
```

## PARTITION BY versus GROUP BY

They group rows by the same rules, so it's worth being clear about when to use which:

| You want... | Use |
|---|---|
| One row per group (a summary report) | GROUP BY |
| Every detail row, plus a figure about its group | PARTITION BY in a window |
| Group totals *and* a share of an overall total | GROUP BY, then a window over the grouped rows |

A common giveaway that you need a window: you wrote a GROUP BY, then joined the result back to the original table to put the group figure next to each row. A single `OVER (PARTITION BY ...)` replaces that whole round trip.

> [!PERF]
> To evaluate `OVER (PARTITION BY category_id)`, the database sorts (or hashes) the rows by `category_id` once and streams through each partition. That's usually much cheaper than the "GROUP BY then join back" alternative, which reads the table twice. Each *different* OVER clause may need its own sort, so a query with five different windows does more work than one with five functions sharing one window.

> [!KEY]
> - `PARTITION BY` splits rows into groups; the window function is computed separately in each group and **every row is kept**.
> - Different window functions in one query can use different partitions.
> - Compute windows before filtering (in a CTE) when the filter would otherwise shrink the partitions.
> - Windows run after GROUP BY, so `SUM(SUM(x)) OVER ()` gives each group's share of the grand total.
> - In grouped queries, windows may only use grouped columns and aggregates.
