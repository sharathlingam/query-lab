Data rarely sits in a table in exactly the shape you want to show. Titles need trimming, prices need rounding, dates need reformatting, missing values need a sensible default. You could fix all of that in application code after the query runs, but SQL can do it for you, right where the data lives, with **functions**.

Think of a spreadsheet formula like `=UPPER(A2)` that you drag down a column: it runs once for each row and fills in one result per row. A **scalar function** works the same way. It takes one or more values from a single row and returns exactly one value for that row.

## Scalar versus aggregate

You already know the other kind of function. **Aggregate** functions such as `COUNT`, `SUM` and `AVG` read *many* rows and return *one* value per group. Scalar functions never change the number of rows: 60 books in, 60 results out.

| | Scalar function | Aggregate function |
|---|---|---|
| Input | Values from one row | A column across many rows |
| Output | One value per row | One value per group |
| Row count | Unchanged | Collapsed (by GROUP BY, or to one row) |
| Examples | `upper()`, `round()`, `substr()`, `date()` | `COUNT()`, `SUM()`, `AVG()`, `MAX()` |

Run this one and compare it with the aggregate query below it:

```sql run
SELECT title, upper(title) AS shouting, length(title) AS chars
FROM books
LIMIT 5;
```

```sql
SELECT COUNT(*) AS books, MAX(price) AS top_price
FROM books;   -- one row: 60 | 54.99
```

The scalar query returns five rows, each with its own computed values. The aggregate query collapses all 60 books into a single summary row.

## Syntax

```sql
function_name(argument1, argument2, ...)
```

An argument can be a column, a literal (`'abc'`, `2`), an arithmetic expression (`price * 1.2`), or the result of another function. Function names are case-insensitive, just like keywords: `UPPER(title)` and `upper(title)` are the same. This chapter writes them in lowercase so they stand out from keywords.

## Nesting functions

Because a function returns a value, you can pass that value straight into another function. SQL evaluates nested calls **from the inside out**, the same way you would read `f(g(x))` in maths.

```sql run
SELECT
  title,
  substr(title, 1, 3)               AS first_three,
  upper(substr(title, 1, 3))        AS code,
  price,
  round(price * 1.2, 2)             AS price_plus_20pct
FROM books
WHERE category_id = 13;
```

`substr(title, 1, 3)` takes 3 characters starting at position 1. `upper(...)` then capitalises that piece. In the last column the multiplication happens first, and `round(..., 2)` tidies the result to two decimal places. Try changing `3` to `5`, or `1.2` to `0.9`, and run it again.

## Functions work in every clause

Anywhere SQL expects a value, you can use a function: SELECT, WHERE, ORDER BY, GROUP BY and HAVING.

```sql run
SELECT title, length(title) AS chars
FROM books
WHERE length(title) < 12
ORDER BY chars DESC, title;
```

Here `length()` filters rows in WHERE, appears as an output column, and (through its alias) drives the sort. Notice the WHERE clause repeats the function instead of using the alias `chars`: WHERE is evaluated before SELECT, so in standard SQL the alias does not exist yet. (SQLite is lenient about this, but other databases are not, so repeating the expression is the portable habit.)

```exercise
c7-long-titles
```

### Grouping by a computed value

A function in GROUP BY lets you group by something that isn't stored as its own column. Every `published_date` looks like `'2021-05-20'`, so its first four characters are the year:

```sql run
SELECT
  substr(published_date, 1, 4) AS year,
  COUNT(*)                     AS books,
  round(AVG(price), 2)         AS avg_price
FROM books
GROUP BY substr(published_date, 1, 4)
ORDER BY year DESC
LIMIT 8;
```

Look at `round(AVG(price), 2)`: a scalar function wrapped around an aggregate. The aggregate computes one average per group, then `round()` formats it. The reverse also works and is very common: `SUM(quantity * unit_price)` computes a value per row, then sums those values.

```exercise
c7-books-by-letter
```

## NULL in, NULL out

Most scalar functions follow one simple rule: if an argument is NULL, the result is NULL. "The uppercase of an unknown email" is still unknown.

```sql run
SELECT id, first_name, email, upper(email) AS upper_email, length(email) AS email_length
FROM customers
WHERE id IN (1, 2, 4, 13);
```

Customers 4 and 13 have no email, so both computed columns are NULL for them.

> [!WARNING]
> NULLs from functions travel into your filters. `WHERE length(email) < 25` silently drops customers with no email, because `NULL < 25` is unknown, not true. If those rows matter, handle them explicitly with `IS NULL`, or replace the NULL with a default (`COALESCE`, coming in the Logical Functions lesson).

A few functions are designed to *handle* NULL instead of passing it on: `coalesce()`, `ifnull()`, `concat()` and `typeof()` among them. You'll meet each of them in this chapter.

## Deterministic and non-deterministic functions

Almost every function is **deterministic**: the same input always produces the same output. `upper('sql')` is `'SQL'` today and forever. A few are not: `random()` returns a new number on each call, and `date('now')` depends on when you run the query.

```sql
SELECT random() AS raw_random_number, date('now') AS today;
```

Paste that into any playground and run it twice: the first column changes every time. That's fine for exploring, but remember it when you write reports: a query that uses `'now'` gives different answers on different days.

## A preview of the performance cost

> [!PERF]
> A function on a column in WHERE can stop the database from using an index on that column. The `customers` table has an index on `email` (created by its UNIQUE constraint). `WHERE email = '...'` can jump straight to the row; `WHERE upper(email) = '...'` must compute `upper()` for *every* row, because the index stores the original values, not the uppercase ones. Run the query below, then delete `upper(` and `)` (and lowercase the address) and run it again: the plan changes from `SCAN` (read every row) to `SEARCH ... USING INDEX`.

```sql run
EXPLAIN QUERY PLAN
SELECT * FROM customers
WHERE upper(email) = 'ZOE.SMITH@EXAMPLE.COM';
```

A condition that can use an index is called **sargable** (from "Search ARGument ABLE"). On 50 rows it makes no difference; on 50 million it is the difference between milliseconds and minutes. Chapter 10 covers indexes properly. For now, the habit is: apply functions to the *constant side* of a comparison when you can, and leave the column bare.

> [!DIALECT]
> Function names vary more between databases than any other part of SQL. `length()` is `LEN()` in SQL Server, and in MySQL `LENGTH()` counts *bytes* while `CHAR_LENGTH()` counts characters. `substr()` is spelled `SUBSTRING()` in SQL Server. The core ideas in this chapter carry over everywhere; the exact names are worth a quick search when you switch databases.

> [!KEY]
> - A **scalar** function returns one value per row; an **aggregate** returns one value per group.
> - Functions can be nested and are evaluated from the inside out: `upper(substr(title, 1, 3))`.
> - You can use functions in SELECT, WHERE, ORDER BY, GROUP BY and HAVING, and wrap them around aggregates: `round(AVG(price), 2)`.
> - Most functions return NULL when any argument is NULL.
> - A function applied to an indexed column in WHERE can prevent index use; keep the column bare when you can.
