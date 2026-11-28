Some questions can't be answered in one step. "Which books cost more than the average book?" sounds simple, but before you can compare each price with the average, you have to *know* the average. You could run one query to get it (25.57), copy the number, and paste it into a second query. That works until a price changes and your pasted number is out of date.

A **subquery** removes the copy-and-paste step: it's a complete SELECT written inside another statement, in parentheses. The database runs the inner query and uses its result in the outer one, every time, with fresh data.

## Three shapes of subquery

What a subquery returns decides where you can put it:

| Shape | Returns | Typical place | Example |
|---|---|---|---|
| **Scalar** | one row, one column (a single value) | anywhere a value fits: SELECT, WHERE, HAVING | `(SELECT AVG(price) FROM books)` |
| **List** | one column, many rows | after `IN` / `NOT IN` | `(SELECT author_id FROM books)` |
| **Table** | many rows and columns | in FROM, as a *derived table* | `(SELECT category_id, COUNT(*) ... GROUP BY ...)` |

```sql
SELECT ...
FROM   (table subquery) AS alias
WHERE  column > (scalar subquery)
  AND  column IN (list subquery);
```

## Scalar subqueries

A scalar subquery stands in for a single value. Here it appears twice: in WHERE to filter, and in SELECT to show how far above average each book is.

```sql run
SELECT
  title,
  price,
  round(price - (SELECT AVG(price) FROM books), 2) AS above_average_by
FROM books
WHERE price > (SELECT AVG(price) FROM books)
ORDER BY price DESC, title;
```

Read it inside-out: `(SELECT AVG(price) FROM books)` is evaluated, giving about 25.57, and the outer query then behaves as if you had typed that number. Change a price with an UPDATE and the query adapts without editing.

Why not write `WHERE price > AVG(price)`? Because WHERE looks at one row at a time, and an aggregate needs the whole table. SQLite rejects that with "misuse of aggregate function". The subquery computes the aggregate separately and hands back just the number.

> [!WARNING]
> A scalar subquery must return **at most one row**. If it returns none, its value is NULL. If it returns several, PostgreSQL and SQL Server raise an error ("more than one row returned by a subquery"), but SQLite silently uses the **first** row and carries on. Run the query below: Databases has five books, yet SQLite happily compares against just one of their prices.

```sql run
SELECT title, price
FROM books
WHERE price = (SELECT price FROM books WHERE category_id = 13);
```

If you meant "equal to any of those prices", you need `IN`, not `=`.

## IN with a subquery

`IN (list subquery)` keeps the rows whose value appears anywhere in the list. Which authors have written a Databases book?

```sql run
SELECT name, country
FROM authors
WHERE id IN (SELECT author_id FROM books WHERE category_id = 13);
-- Compare with the JOIN version:
--   SELECT a.name, a.country FROM authors a
--   JOIN books b ON b.author_id = a.id
--   WHERE b.category_id = 13;
```

The subquery returns five `author_id` values (two authors wrote two books each), but each author appears **once** in the result: IN only asks "is this id in the list?". Run the JOIN version from the comment and you get five rows, with Priya Raman and Arjun Mehta repeated, because a join produces one row per matching *pair*. You'd need DISTINCT to fix it.

```exercise
c8-top-priced
```

## The NOT IN trap

`NOT IN` looks like the natural opposite. Which employees have never been assigned an order?

```sql run
SELECT id, name
FROM employees
WHERE id NOT IN (SELECT employee_id FROM orders);
-- Now add  WHERE employee_id IS NOT NULL  inside the subquery and run again.
```

No rows at all, even though nine employees have never handled an order. The cause is the online orders, whose `employee_id` is NULL. `id NOT IN (5, 9, NULL)` means `id <> 5 AND id <> 9 AND id <> NULL`. The last comparison is *unknown* for every id, and `AND` with an unknown can never become true, so every row is filtered out.

> [!WARNING]
> If a `NOT IN` subquery can return even **one NULL**, the whole `NOT IN` returns no rows, silently. Either filter NULLs inside the subquery (`WHERE employee_id IS NOT NULL`), or use `NOT EXISTS`, which doesn't have this problem. Plain `IN` is safe: a NULL in the list just never matches.

## EXISTS and NOT EXISTS

`EXISTS (subquery)` is true if the subquery returns **at least one row**, and false if it returns none. It never compares values, so NULLs can't confuse it.

```sql run
SELECT e.id, e.name, e.title
FROM employees AS e
WHERE NOT EXISTS (
  SELECT 1
  FROM orders AS o
  WHERE o.employee_id = e.id
);
```

Nine employees, mostly managers and warehouse staff. Two details to notice:

- **`SELECT 1`** is a convention. EXISTS only cares whether a row exists, not what's in it, so `SELECT *` or `SELECT NULL` behave identically.
- The subquery mentions **`e.id`**, a column from the *outer* query. That makes it a **correlated subquery**: it's evaluated in the context of each employee. They're the subject of the next lesson.

```exercise
c8-idle-employees
```

## Derived tables: subqueries in FROM

A subquery in FROM produces a temporary result that the outer query treats like a table. This is how you aggregate an aggregate. "On average, how many books does a category have?" needs a count per category first, and then the average of those counts:

```sql run
SELECT
  round(AVG(book_count), 2) AS avg_books_per_category,
  MAX(book_count)           AS largest_category
FROM (
  SELECT category_id, COUNT(*) AS book_count
  FROM books
  GROUP BY category_id
) AS per_category;
```

The inner query returns 12 rows (one per category that has books); the outer query summarises them. Give the derived table an alias (`AS per_category`) and name its computed columns (`AS book_count`) so the outer query can refer to them.

> [!DIALECT]
> SQLite lets you leave a derived table without an alias, but MySQL and SQL Server reject that ("Every derived table must have its own alias"), and PostgreSQL required one until version 16. Always write the alias.

## Subquery or join?

Many questions can be answered either way. Some rules of thumb:

- **Use IN / EXISTS** when you only *filter* by the other table ("customers who have ordered") and don't need its columns. There's no risk of duplicated rows.
- **Use a JOIN** when you need columns from both tables in the output ("customers *and* their order dates").
- **Use NOT EXISTS** (or a LEFT JOIN ... IS NULL) for "has no matching row", rather than NOT IN on a nullable column.
- **Use a derived table** when you must aggregate in two stages.

Modern query planners often turn IN and EXISTS subqueries into joins internally, so pick the form that states your question most clearly. You'll see how SQLite plans them in the next lesson.

> [!KEY]
> - A subquery is a SELECT inside another statement. Its shape (single value, list, or table) decides where it can go.
> - Scalar subqueries supply one value; zero rows give NULL, and SQLite silently uses the first row if there are several.
> - `IN (subquery)` filters without duplicating rows; `NOT IN` returns nothing if the subquery yields any NULL.
> - `EXISTS` / `NOT EXISTS` test whether any row matches and are NULL-safe.
> - A subquery in FROM is a derived table: always alias it, and name its computed columns.
