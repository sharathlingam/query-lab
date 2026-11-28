The subqueries in the previous lesson were self-contained. `(SELECT AVG(price) FROM books)` returns the same number no matter which book the outer query is looking at. But many questions need a comparison that *changes from row to row*: "books priced above **their own category's** average", "each customer's **latest** order". For those, the inner query has to know which outer row it's working for.

A **correlated subquery** does exactly that: it refers to a column of the outer query. That reference is the "correlation".

## The mental model: once per outer row

Picture the database walking through the outer table one row at a time. For each row, it plugs that row's values into the subquery, runs it, and uses the answer for that row only.

```text
for each book b in books:
    avg = (average price of books whose category_id = b.category_id)
    if b.price > avg: keep b
```

The subquery is the inner loop. Logically, it runs once for every outer row. (The planner may find a faster way to get the same answer, but this model always tells you what the result will be.)

```sql
SELECT ...
FROM outer_table AS o
WHERE o.column > (
  SELECT AGG(i.column)
  FROM inner_table AS i
  WHERE i.key = o.key      -- the correlation: refers to the outer row
);
```

## Above their category's average

Two aliases of the same table make the correlation readable: `b` is the book being tested, and `b2` is "the other books in its category".

```sql run
SELECT
  b.title,
  b.category_id,
  b.price,
  round((SELECT AVG(b2.price) FROM books AS b2
         WHERE b2.category_id = b.category_id), 2) AS category_avg
FROM books AS b
WHERE b.price > (SELECT AVG(b2.price) FROM books AS b2
                 WHERE b2.category_id = b.category_id)
ORDER BY b.category_id, b.price DESC;
```

For *Clean Functions* (Programming, 54.99), the subquery averages the six Programming books (44.16), and 54.99 passes. For a 9.99 children's book, it averages only children's books (9.24), so a book that's cheap overall still counts as "above average" in its own aisle.

> [!NOTE]
> Look closely at Data Science: *Data Cleaning Cookbook* costs 39.99 and the category average is shown as 39.99, yet the book counts as "above". The five prices really do average 39.99 on paper, but in binary floating point the computed average comes out a hair below (39.98999…). Comparisons on computed decimals can flip at the boundary; when exact ties matter, round both sides or store money as integer cents.

```exercise
c8-cheapest-in-category
```

## Latest order per customer

A correlated subquery in SELECT adds a computed column per row. Here each customer gets the date of their most recent order:

```sql run
SELECT
  c.id,
  c.first_name,
  c.last_name,
  (SELECT MAX(o.order_date) FROM orders AS o
   WHERE o.customer_id = c.id) AS last_order
FROM customers AS c
WHERE c.id BETWEEN 40 AND 46;
```

Customers who never ordered get NULL, because MAX over zero rows is NULL. A LEFT JOIN with GROUP BY gives the same answer; the subquery version reads more directly as "for each customer, look up...".

To fetch the *whole* latest order row rather than just its date, let the subquery pick the order's id. `ORDER BY ... LIMIT 1` inside the subquery also lets you decide what happens on ties:

```sql run
SELECT o.id, o.customer_id, o.order_date, o.status
FROM orders AS o
WHERE o.id = (
  SELECT o2.id
  FROM orders AS o2
  WHERE o2.customer_id = o.customer_id
  ORDER BY o2.order_date DESC, o2.id DESC
  LIMIT 1
)
ORDER BY o.customer_id;
```

If a customer placed two orders on their latest day, `o2.id DESC` picks the higher id, so every customer gets exactly one row. Comparing `o.order_date = (SELECT MAX(...))` instead would return *both* orders of a tie, which is sometimes what you want and sometimes not. Decide deliberately.

> [!NOTE]
> "The top row per group" is such a common question that SQL has a dedicated tool for it: window functions such as `ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY order_date DESC)`, coming in Chapter 9. The correlated subquery works everywhere and is worth knowing, but the window version is usually clearer and faster on large tables.

## EXISTS: "has at least one"

EXISTS subqueries are almost always correlated, because "does a matching row exist?" only makes sense relative to the outer row. Some typical shapes:

```sql
-- customers who have written at least one 5-star review
WHERE EXISTS (SELECT 1 FROM reviews AS r
              WHERE r.customer_id = c.id AND r.rating = 5)

-- books nobody has reviewed yet
WHERE NOT EXISTS (SELECT 1 FROM reviews AS r WHERE r.book_id = b.id)
```

You can combine several in one WHERE clause, each answering one yes/no question about the outer row.

```exercise
c8-buyers-no-reviews
```

## The unqualified-column trap

Inside a subquery, an unqualified column name refers to the **nearest** table that has a column of that name, and that's the inner one. Spot the bug:

```sql run
SELECT COUNT(*) AS books_above_category_avg
FROM books AS b
WHERE price > (SELECT AVG(price) FROM books
               WHERE category_id = category_id);
```

`category_id = category_id` compares the inner book's column with *itself*, which is always true. The correlation is gone, the subquery averages the whole table, and you get 23 (the count above the overall average) instead of 31. No error, just a wrong number. Change the inner part to `FROM books AS b2 WHERE b2.category_id = b.category_id` and run it again.

> [!WARNING]
> In correlated subqueries, give every table an alias and qualify every column (`b.category_id`, `b2.category_id`). It costs a few keystrokes and prevents a class of bug that no error message will ever point out.

## Performance

"Once per outer row" sounds expensive, and done literally it can be: 10,000 customers means 10,000 runs of the inner query. Whether that matters depends on how cheap each run is and how clever the planner is. SQLite will show you its plan:

```sql run
EXPLAIN QUERY PLAN
SELECT c.id
FROM customers AS c
WHERE EXISTS (SELECT 1 FROM orders AS o WHERE o.customer_id = c.id);
```

SQLite scans `customers` and, for the EXISTS check, builds a temporary **automatic index** on `orders.customer_id` so that each lookup is a quick search instead of a full scan. Replace the WHERE clause with the category-average query from earlier and you'll see `CORRELATED SCALAR SUBQUERY` with a `SCAN` of `books` inside it: the inner query really does re-read the table for each outer row.

> [!PERF]
> Many planners (PostgreSQL, SQL Server, MySQL 8) rewrite `EXISTS` and `IN` subqueries into semi-joins and anti-joins internally, so they're often as fast as the equivalent JOIN. Correlated *scalar* subqueries are harder to rewrite and are frequently executed per row. Two remedies: index the column the subquery searches on (here `orders.customer_id` or `books.category_id`), or compute all the per-group values once, in a derived table or CTE, and join to it. The next lesson shows that second approach.

> [!KEY]
> - A correlated subquery refers to the outer query's columns, so its result can differ for every outer row.
> - Mental model: the subquery runs once per outer row, with that row's values plugged in.
> - Classic uses: compare with a per-group aggregate, look up a per-row latest/first value, and EXISTS / NOT EXISTS checks.
> - Alias every table and qualify every column; an unqualified name silently binds to the inner table.
> - Index the correlated column, or pre-aggregate once and join, when the outer table is large.
