You already know how to ask "what is the average book price?" with `AVG(price)`, and "what is the average price *per category*?" with GROUP BY. Both answers come at a cost: the individual books disappear. You get one summary row (or one per group) and lose the detail.

Very often you want both at once. "Show me every book, and next to each one, the store-wide average price, so I can see which books are expensive." That is what **window functions** do. A window function computes a value over a set of rows — the *window* — and writes the answer onto **every row**, without collapsing anything.

A useful picture: GROUP BY is a summary report that *replaces* the list. A window function is a sticky note you attach to each line of the list, with a number computed from other lines.

## The syntax

A window function is an ordinary function call followed by the keyword OVER:

```sql
function_name(arguments) OVER (
  PARTITION BY ...   -- optional: split rows into independent groups
  ORDER BY ...       -- optional: give the rows an order inside each group
  frame              -- optional: which neighbouring rows to look at
)
```

All three parts inside the parentheses are optional. This lesson uses the simplest form, an empty `OVER ()`, which means "the window is every row in the result". The rest of the chapter fills in the parentheses one piece at a time.

Any aggregate you know — `SUM`, `AVG`, `COUNT`, `MIN`, `MAX` — becomes a window function when you add OVER. There are also functions that *only* work as window functions, like `ROW_NUMBER()` and `LAG()`, which you'll meet later.

## Aggregate versus window

The plain aggregate `SELECT ROUND(AVG(price), 2) FROM books;` returns a single row: 25.57. Now the same average as a window function. Every book keeps its row, and each row carries the average:

```sql run
SELECT title,
       price,
       ROUND(AVG(price) OVER (), 2) AS avg_price
FROM books;
```

Sixty rows in, sixty rows out. The `avg_price` column is identical on every row because the window — all rows — is the same for every row. That looks repetitive, but it becomes powerful the moment you *compute with it*.

## Computing with the window value

Because the average now sits on the same row as `price`, you can use both in one expression. Here is each book's distance from the average, plus the number of books and the price range, all in one pass:

```sql run
SELECT title,
       price,
       ROUND(price - AVG(price) OVER (), 2) AS vs_average,
       COUNT(*)   OVER () AS books_in_store,
       MIN(price) OVER () AS cheapest,
       MAX(price) OVER () AS priciest
FROM books
ORDER BY vs_average DESC;
```

Positive `vs_average` means more expensive than a typical book. Try replacing `AVG` with `MAX` inside the subtraction to see how far each book is from the most expensive one.

```exercise
c9-diff-from-average
```

### Percent of total

The classic use of `OVER ()` is a share of a total. What fraction of all copies in the warehouse is each Mystery book?

```sql run
SELECT title,
       stock,
       SUM(stock) OVER () AS total_stock,
       ROUND(100.0 * stock / SUM(stock) OVER (), 1) AS pct_of_stock
FROM books
WHERE category_id = 5
ORDER BY pct_of_stock DESC;
```

> [!WARNING]
> `stock` and `SUM(stock)` are both integers, and in SQLite integer divided by integer is integer division: `52 / 179` is `0`. Multiplying by `100.0` first (not `100`) turns the calculation into decimal maths. Write `100 * stock / SUM(stock) OVER ()` and run it again to see every share become a whole number.

Look at `total_stock`: it is **179**, not the whole store's 1,385. That's not a bug. It tells you *when* the window function runs.

## Where window functions run

In the logical order of a SELECT, window functions are evaluated **late** — after the rows have been filtered and grouped, but before the final sort and limit:

1. `FROM` and `JOIN` — build the rows
2. `WHERE` — filter rows
3. `GROUP BY` — form groups
4. `HAVING` — filter groups
5. **window functions** — computed over the rows that survived
6. `SELECT` expressions and `DISTINCT`
7. `ORDER BY`
8. `LIMIT` / `OFFSET`

```widget
execution-order
```

Two consequences follow directly.

**The window only sees rows that passed WHERE.** That's why the Mystery query above totalled only Mystery stock: the other categories were gone before the window function looked.

**LIMIT runs after the window.** So you can show a page of results *and* the total number of matching rows in one query, which is handy for "showing 5 of 60" in an app:

```sql run
SELECT title,
       price,
       COUNT(*) OVER () AS total_matches
FROM books
ORDER BY price DESC
LIMIT 5;
```

Only five rows come back, yet `total_matches` says 60, because the count was taken before LIMIT cut the list down.

### You can't filter on a window function in WHERE

The flip side: since WHERE runs *before* windows exist, it cannot refer to them. Suppose you want only the books priced above the store-wide average:

```sql run expect-error
SELECT title, price
FROM books
WHERE price > AVG(price) OVER ();
```

SQLite refuses with *misuse of window function AVG()*. The same goes for HAVING. The fix is to compute the window value in one step and filter in the next — a CTE (or a subquery in FROM) is the natural tool:

```sql run
WITH priced AS (
  SELECT title,
         price,
         AVG(price) OVER () AS avg_price
  FROM books
)
SELECT title, price, ROUND(avg_price, 2) AS avg_price
FROM priced
WHERE price > avg_price
ORDER BY price DESC, title;
```

Inside the CTE the window value is just another column, so the outer query can filter, sort and compute with it freely. You'll use this "compute in a CTE, filter outside" pattern constantly in this chapter.

> [!NOTE]
> For this particular question a scalar subquery also works: `WHERE price > (SELECT AVG(price) FROM books)`. The CTE pattern wins as soon as the window gets more specific (per category, per customer, ranked...), which is exactly where this chapter is heading.

```exercise
c9-stock-share
```

> [!DIALECT]
> Window functions are standard SQL and work the same way in PostgreSQL, SQL Server, Oracle and SQLite (3.25+). MySQL only gained them in **8.0** — on MySQL 5.7 every query in this chapter fails. Some analytical databases (Snowflake, BigQuery, DuckDB, Databricks) add a `QUALIFY` clause that filters on window results directly, e.g. `QUALIFY price > AVG(price) OVER ()`. PostgreSQL, MySQL, SQL Server and SQLite don't have it, so the CTE pattern is the portable choice.

> [!KEY]
> - A window function computes over a set of rows but **keeps every row**; GROUP BY collapses them.
> - Add `OVER (...)` to an aggregate to make it a window function; `OVER ()` means "all rows in the result".
> - Window values can be used in expressions on the same row: differences, ratios, percent of total (use `100.0` to avoid integer division).
> - Windows run after WHERE, GROUP BY and HAVING, and before ORDER BY and LIMIT.
> - You can't use a window function in WHERE or HAVING — compute it in a CTE, then filter outside.
