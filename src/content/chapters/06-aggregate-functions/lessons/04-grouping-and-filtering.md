Grouped queries can filter at two different moments, and SQL has a separate clause for each:

- **WHERE** filters **rows**, before they're grouped. "Only count orders that weren't cancelled."
- **HAVING** filters **groups**, after the aggregates are computed. "Only show customers with at least 10 orders."

Back to the receipts-in-envelopes picture: WHERE decides which receipts go into the envelopes at all; HAVING decides which finished envelopes you hand over, based on the total written on the front.

```sql
SELECT ..., AGG(...)
FROM ...
WHERE    row_condition         -- before grouping: plain columns only
GROUP BY ...
HAVING   group_condition       -- after grouping: may use aggregates
ORDER BY ...;
```

## HAVING: filtering groups

Which authors have written at least three books? The count only exists per author, after grouping, so the condition goes in HAVING:

```sql run
SELECT a.name, count(*) AS books
FROM authors a
JOIN books b ON b.author_id = a.id
GROUP BY a.id, a.name
HAVING count(*) >= 3
ORDER BY books DESC, a.name;
```

Change `>= 3` to `>= 4` and run it again: only two authors remain. Every group is still built and counted; HAVING just throws away the ones that fail the test.

Put the same condition in WHERE and the query doesn't run at all. WHERE looks at one row at a time, before any groups or counts exist:

```sql run expect-error
SELECT a.name, count(*) AS books
FROM authors a
JOIN books b ON b.author_id = a.id
WHERE count(*) >= 3
GROUP BY a.id, a.name;
```

## Using both in one query

Real questions often need both filters. "Which customers spent more than 500 on orders that weren't cancelled?" has a row condition (status) and a group condition (total spend):

```sql run
SELECT c.first_name, c.last_name,
       count(DISTINCT o.id) AS orders,
       round(sum(oi.quantity * oi.unit_price), 2) AS spent
FROM customers c
JOIN orders o       ON o.customer_id = c.id
JOIN order_items oi ON oi.order_id = o.id
WHERE o.status <> 'cancelled'
GROUP BY c.id, c.first_name, c.last_name
HAVING sum(oi.quantity * oi.unit_price) > 500
ORDER BY spent DESC, c.last_name, c.first_name;
```

Follow the logical order: the joins build one row per order line; WHERE removes lines from cancelled orders; GROUP BY puts the remaining lines into one group per customer; `sum(...)` totals each group; HAVING keeps only the totals above 500. Move the status check out of WHERE and the cancelled orders would quietly inflate everyone's spend — and could push someone over the 500 line who doesn't belong there.

HAVING can also test an aggregate you **don't display**. This lists only category names, keeping the categories whose average price is above 30:

```sql run
SELECT c.name AS category
FROM categories c
JOIN books b ON b.category_id = c.id
GROUP BY c.id, c.name
HAVING avg(b.price) > 30
ORDER BY category;
```

> [!PERF]
> HAVING can technically filter on grouped columns too — `GROUP BY category_id HAVING category_id = 12` works. But then the database groups and aggregates *every* category before discarding eleven of them. `WHERE category_id = 12` drops the rows up front, so there's less to group, and an index on `category_id` can be used to find them. Rule: **if a condition doesn't need an aggregate, put it in WHERE.**

> [!DIALECT]
> SQLite and MySQL let HAVING refer to a SELECT alias (`HAVING books >= 3`). PostgreSQL and SQL Server don't — there you must repeat the expression (`HAVING count(*) >= 3`). Repeating it works everywhere.

```exercise
c6-repeat-customers
```

## Counting only some rows: the FILTER clause

Sometimes you want several different counts per group, each over a different subset of rows: total orders, delivered orders and cancelled orders, side by side. WHERE can't do that — it removes rows for *every* aggregate at once. Instead, give each aggregate its own filter:

```sql run
SELECT cu.country,
       count(*)                                      AS orders,
       count(*) FILTER (WHERE o.status = 'delivered') AS delivered,
       count(*) FILTER (WHERE o.status = 'cancelled') AS cancelled
FROM orders o
JOIN customers cu ON cu.id = o.customer_id
GROUP BY cu.country
ORDER BY orders DESC, cu.country;
```

`AGG(...) FILTER (WHERE condition)` feeds only the rows that pass the condition into that one aggregate. It works with any aggregate: `sum(oi.quantity * oi.unit_price) FILTER (WHERE o.status <> 'cancelled')` is "revenue, ignoring cancelled orders", right next to a `count(*)` that still includes them. This style is called **conditional aggregation**, and it's how you turn rows into a compact report with one column per category of interest.

### The portable alternative: CASE

FILTER isn't available everywhere. The classic, works-anywhere version uses a CASE expression inside the aggregate. You'll study CASE properly in the Scalar Functions chapter; for now, read `CASE WHEN condition THEN a ELSE b END` as "a if the condition is true, otherwise b":

```sql
SELECT cu.country,
       count(*)                                                 AS orders,
       sum(CASE WHEN o.status = 'cancelled' THEN 1 ELSE 0 END)  AS cancelled
FROM orders o
JOIN customers cu ON cu.id = o.customer_id
GROUP BY cu.country;
```

Each row contributes 1 to the sum if it's cancelled and 0 otherwise, so the sum is a count of cancelled rows.

> [!WARNING]
> `count(o.status = 'cancelled')` looks like it should work, but it counts **every** row: the comparison produces 0 or 1, and `count()` counts any non-NULL value, zeros included. Use `count(*) FILTER (WHERE ...)` or `sum(CASE ... THEN 1 ELSE 0 END)`.

> [!DIALECT]
> FILTER is standard SQL, supported by SQLite (3.30+) and PostgreSQL. MySQL, SQL Server and Oracle don't support it — use the CASE form there. In SQLite and MySQL, `sum(status = 'cancelled')` also works because comparisons return 1 or 0, but it fails in PostgreSQL and SQL Server.

## Percentages and the integer-division trap

A share is a part divided by a whole. In SQLite, dividing one integer by another throws away the fraction, and counts are always integers:

```sql run
SELECT count(*) AS orders,
       count(*) FILTER (WHERE status = 'cancelled') AS cancelled,
       100 * count(*) FILTER (WHERE status = 'cancelled') / count(*) AS pct_int,
       count(*) FILTER (WHERE status = 'cancelled') / count(*) * 100 AS pct_zero,
       round(100.0 * count(*) FILTER (WHERE status = 'cancelled') / count(*), 1) AS cancel_pct
FROM orders;
```

26 of 220 orders were cancelled — 11.8%. Only the last column gets it right:

- `pct_int` is **11**: `2600 / 220` is integer division, so the .8 is chopped off.
- `pct_zero` is **0**: `26 / 220` is `0` in integer arithmetic, and `0 * 100` is still 0. This one silently turns every share into zero.
- `cancel_pct` starts with `100.0`, a real number, so the whole calculation stays in real arithmetic. Then `round(..., 1)` tidies it for display.

> [!WARNING]
> Put the `100.0` **first**. `100.0 * part / whole` is evaluated left to right, so the real number infects everything that follows. `part / whole * 100.0` has already done the integer division before the `100.0` arrives.

```exercise
c6-cancellation-rate
```

> [!KEY]
> - **WHERE** filters rows before grouping; **HAVING** filters groups after aggregation. Aggregates belong in HAVING, never WHERE.
> - Put every condition that doesn't need an aggregate in WHERE: less to group, and indexes can help.
> - HAVING can test aggregates that aren't in the SELECT list.
> - `AGG(...) FILTER (WHERE ...)` aggregates a subset of each group's rows; `sum(CASE WHEN ... THEN 1 ELSE 0 END)` is the portable equivalent.
> - For percentages write `100.0 * part / whole`, then `round()` — integer division otherwise truncates, or zeroes, the result.
