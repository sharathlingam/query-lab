Subqueries let you answer questions in steps, but they nest *inside-out*: to read a query with a derived table inside a derived table, you start in the middle and work outwards. Past two levels, nobody enjoys that.

A **common table expression** (CTE) lets you write the same steps *top to bottom* instead. Each step gets a name, and later steps (and the final query) use that name as if it were a table. A long query starts to read like a recipe: first compute this, then that, then show the result.

## Syntax

```sql
WITH
  step_one AS (
    SELECT ...
  ),
  step_two AS (
    SELECT ... FROM step_one ...   -- later CTEs can use earlier ones
  )
SELECT ...
FROM step_two;
```

- `WITH` comes first, before the main statement.
- Each CTE is `name AS (query)`. Separate multiple CTEs with commas, and write `WITH` only once.
- There's **no comma** after the last CTE: the main query follows straight on.
- A CTE exists only for the statement it's attached to. Once the statement finishes, the name is gone.

## Your first CTE

Here's the "average books per category" derived table from the first lesson of this chapter, rewritten as a CTE:

```sql run
WITH per_category AS (
  SELECT category_id, COUNT(*) AS book_count
  FROM books
  GROUP BY category_id
)
SELECT
  round(AVG(book_count), 2) AS avg_books_per_category,
  MAX(book_count)           AS largest_category
FROM per_category;
```

The logic is identical; only the layout changes. The step comes first with a meaningful name, and the final SELECT reads `FROM per_category` like any other table.

## Chaining steps

CTEs shine when a question needs several stages. Who are the best customers, and how big are their orders on average? That takes three steps:

1. Total each (non-cancelled) order.
2. Roll those order totals up per customer.
3. Attach names and sort.

```sql run
WITH order_totals AS (
  SELECT o.id AS order_id, o.customer_id,
         SUM(oi.quantity * oi.unit_price) AS total
  FROM orders AS o
  JOIN order_items AS oi ON oi.order_id = o.id
  WHERE o.status <> 'cancelled'
  GROUP BY o.id, o.customer_id
),
customer_totals AS (
  SELECT customer_id, COUNT(*) AS orders, SUM(total) AS spend
  FROM order_totals                      -- uses the first CTE
  GROUP BY customer_id
)
SELECT c.first_name, c.last_name, ct.orders,
       round(ct.spend, 2)             AS spend,
       round(ct.spend / ct.orders, 2) AS avg_order
FROM customer_totals AS ct
JOIN customers AS c ON c.id = ct.customer_id
ORDER BY ct.spend DESC
LIMIT 5;
```

Notice that `COUNT(*)` in `customer_totals` counts *orders*, not order lines, because each row of `order_totals` is already one order. Doing the grouping in two stages avoids the `COUNT(DISTINCT ...)` juggling you'd need in a single query.

> [!TIP]
> **Debug step by step.** When a CTE query gives a surprising answer, replace the final SELECT with `SELECT * FROM order_totals;` and run it. Check that step's rows, then move on to `SELECT * FROM customer_totals;`. Each CTE can be inspected on its own, which is much harder with nested subqueries.

### Using a CTE more than once

A CTE can be referenced several times in the same statement, including inside a subquery. "Which orders are worth more than double the average order?" needs the order totals twice: once to compute the average, once to filter.

```sql
WITH order_totals AS ( ... as above ... )
SELECT order_id, round(total, 2) AS total
FROM order_totals
WHERE total > 2 * (SELECT AVG(total) FROM order_totals);
```

With nested subqueries you'd have to write the whole order-total query out twice.

```exercise
c8-top-spenders
```

## CTE, view, or derived table?

All three package a query so it can be used like a table. The difference is scope and lifetime:

| | Derived table | CTE | View |
|---|---|---|---|
| Written | inside FROM | in a WITH before the statement | `CREATE VIEW name AS ...` |
| Lives for | that one spot in the query | that one statement | until dropped (stored in the schema) |
| Reusable | no | within the statement, several times | by any query, any user, any time |
| Best for | a quick one-off step | breaking one complex query into readable steps | logic that many queries share |

If you find yourself copying the same CTE into many queries, it probably deserves to be a view.

## CTEs with INSERT, UPDATE and DELETE

A WITH clause can also come before a data-changing statement. The CTE identifies the rows; the main statement changes them. Give every book that has never been ordered a 20% discount:

```sql run
WITH never_ordered AS (
  SELECT b.id
  FROM books AS b
  WHERE NOT EXISTS (SELECT 1 FROM order_items AS oi WHERE oi.book_id = b.id)
)
UPDATE books
SET price = round(price * 0.8, 2)
WHERE id IN (SELECT id FROM never_ordered)
RETURNING id, title, price;
```

`RETURNING` shows the changed rows. The same pattern works for `WITH ... DELETE FROM ...` and `WITH ... INSERT INTO ... SELECT ...`. It's a clean way to separate "which rows?" (which you can test first with a plain SELECT) from "what happens to them?".

> [!WARNING]
> Before any CTE-driven UPDATE or DELETE, run the CTE on its own (`SELECT * FROM never_ordered`) and check the rows. The CTE makes the target set easy to read, but it can't stop you from targeting the wrong one.

```exercise
c8-purge-cancelled-items
```

## MATERIALIZED and NOT MATERIALIZED

The database has two ways to run a CTE. It can **materialize** it: run it once, store the result in a temporary table, and read from that. Or it can **inline** it: paste the CTE's query into the main query, as if you'd written a subquery, and optimise the whole thing together. Inlining lets filters from the outer query reach inside the CTE and use indexes.

SQLite normally decides for itself, but you can give a hint with `AS MATERIALIZED` or `AS NOT MATERIALIZED`:

```sql run
EXPLAIN QUERY PLAN
WITH pricey AS MATERIALIZED (
  SELECT * FROM books WHERE price > 40
)
SELECT title FROM pricey WHERE id = 38;
```

With `MATERIALIZED`, the plan builds the whole `pricey` result and then scans it to find id 38. Delete the word `MATERIALIZED` and run it again: SQLite inlines the CTE and jumps straight to book 38 by its primary key.

> [!PERF]
> Inlining is usually the better choice, which is why it's often the default. Materializing helps when a CTE is expensive and referenced several times, or when you deliberately want it computed once. Treat the hints as a tuning tool: write the query plainly first, look at the plan, and add a hint only when you can measure the difference.

> [!DIALECT]
> CTEs are supported by PostgreSQL, MySQL 8+, SQL Server, Oracle and SQLite. The `MATERIALIZED` / `NOT MATERIALIZED` hints exist only in PostgreSQL (12+) and SQLite. In SQL Server, the statement *before* a WITH must end with a semicolon, which is why you'll often see code written as `;WITH ...`.

> [!KEY]
> - `WITH name AS (query)` names a step; the main statement (and later CTEs) use it like a table.
> - Chain CTEs with commas to read a complex query top to bottom; a CTE can be referenced more than once.
> - Debug by selecting from each CTE in turn.
> - A CTE lasts for one statement; a view is stored and shared; a derived table is a one-off inside FROM.
> - WITH can drive UPDATE, DELETE and INSERT. Check the target rows with a SELECT first.
> - `AS MATERIALIZED` / `AS NOT MATERIALIZED` hint whether the CTE is computed once or inlined.
