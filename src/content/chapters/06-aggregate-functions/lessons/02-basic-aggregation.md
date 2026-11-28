Five functions cover most summaries you'll ever write: `count`, `sum`, `avg`, `min` and `max`. They look simple, and mostly they are. The bugs come from three places: how each one treats **NULL**, what happens when there are **no rows**, and what a **join** does to the rows before they're counted. This lesson goes through all three.

```sql
SELECT count(*),               -- rows
       count(column),          -- non-NULL values
       count(DISTINCT column), -- different non-NULL values
       sum(expr), avg(expr), min(expr), max(expr)
FROM table
WHERE ...;
```

## Three ways to count

`count` has three forms, and they answer three different questions:

| Form | Counts |
|---|---|
| `count(*)` | Rows, no matter what's in them |
| `count(col)` | Rows where `col` is **not NULL** |
| `count(DISTINCT col)` | **Different** non-NULL values of `col` |

The `customers` table has gaps on purpose, which makes the difference visible:

```sql run
SELECT count(*)                AS customers,
       count(email)            AS with_email,
       count(phone)            AS with_phone,
       count(country)          AS country_values,
       count(DISTINCT country) AS countries
FROM customers;
```

There are 50 customers, but only 44 have an email and 37 a phone number: `count(column)` quietly skips NULLs. Every customer has a country, so `count(country)` is 50 — yet there are only 7 *different* countries. Before you write `count(...)`, decide which question you're asking: "how many rows?", "how many rows have this filled in?" or "how many different values?".

```exercise
c6-catalogue-completeness
```

## SUM and AVG skip NULLs too

All aggregates except `count(*)` ignore NULL inputs. For `sum` that's usually what you want — an unknown value adds nothing. For `avg` it changes the meaning of the answer. Five books have no page count recorded:

```sql run
SELECT count(*)                       AS books,
       count(pages)                   AS with_pages,
       sum(pages)                     AS total_pages,
       round(avg(pages), 2)           AS avg_pages,
       sum(pages) / count(*)          AS wrong_avg,
       round(avg(coalesce(pages, 0)), 2) AS missing_as_zero
FROM books;
```

Look at the three "averages":

- `avg(pages)` is **355.29**: total pages divided by the **55** books that have a value. It's the average *of the known values*.
- `sum(pages) / count(*)` is **325**: it divides by all 60 books, as if the missing ones had 0 pages, and — because both sides are integers — throws away the decimals as well.
- `avg(coalesce(pages, 0))` is **325.68**: it replaces each NULL with 0 *before* averaging, so all 60 books count. Use this form only if "missing" really should mean "zero".

None of these is wrong in itself; they answer different questions. What's wrong is getting one when you meant another.

> [!WARNING]
> `sum(x) / count(*)` is not the same as `avg(x)` when `x` has NULLs, and in SQLite it also does **integer division** when both sides are integers (`19541 / 60` is `325`, not `325.68`). Use `avg()`, or multiply by `1.0` first if you really need a custom ratio.

`avg` always returns a real number, even over integers. Raw averages often have long tails like `25.565166666666666`, so wrap them in `round(x, 2)` for display. Round **once, at the end** — rounding every row before summing adds up small errors.

## MIN and MAX work on text and dates

`min` and `max` aren't only for numbers. They use the same comparison as ORDER BY, so on text they give the alphabetically first and last values, and on ISO-8601 dates (`'YYYY-MM-DD'`), alphabetical order *is* chronological order:

```sql run
SELECT min(order_date) AS first_order,
       max(order_date) AS last_order
FROM orders;
```

The order history runs from 2023-01-09 to 2024-12-31. That only works because dates are stored as zero-padded `YYYY-MM-DD` text: a format like `'9/1/2024'` would sort as text and give nonsense. Plain text works the same way, alphabetically:

```sql run
SELECT min(title) AS first_alphabetically,
       max(title) AS last_alphabetically
FROM books;
```

## When there are no rows: sum() vs total()

What's the total of nothing? SQL's answer is NULL, which surprises most people:

```sql run
SELECT count(*)     AS books,
       sum(price)   AS sum_price,
       total(price) AS total_price,
       avg(price)   AS avg_price
FROM books
WHERE price > 100;
```

No book costs more than 100, so `count(*)` is `0`, but `sum` and `avg` are `NULL`. SQLite also has `total()`, which works like `sum` but returns `0.0` for an empty input (and always returns a real number). The portable way to get a zero is `coalesce(sum(price), 0)`.

> [!DIALECT]
> `total()` exists only in SQLite. In PostgreSQL, MySQL and SQL Server, write `COALESCE(SUM(x), 0)`. All of them return NULL from `SUM` over zero rows.

## Gluing values into one string

Sometimes the summary you want is a list: "which books did this author write?" `group_concat(x, separator)` joins every value into one string. Add ORDER BY **inside** the call to control the order of the pieces:

```sql run
SELECT group_concat(title, '; ' ORDER BY published_date) AS titles
FROM books
WHERE author_id = 3;
```

`string_agg(x, separator)` is the same function under its standard name (SQLite 3.44+), and is the one to remember if you also use PostgreSQL or SQL Server. Without the inner ORDER BY, the order of the pieces is whatever order the engine happened to read the rows in — don't rely on it.

> [!DIALECT]
> PostgreSQL: `string_agg(title, '; ' ORDER BY published_date)`. SQL Server: `STRING_AGG(title, '; ') WITHIN GROUP (ORDER BY published_date)`. MySQL: `GROUP_CONCAT(title ORDER BY published_date SEPARATOR '; ')`.

## Aggregates over joins: watch the fan-out

Most useful numbers live across tables. Revenue needs `order_items` (quantities and prices) **and** `orders` (to skip cancelled ones). Join them, filter, then aggregate:

```sql run
SELECT count(*)                                AS order_lines,
       count(DISTINCT o.id)                    AS orders,
       sum(oi.quantity)                        AS units,
       round(sum(oi.quantity * oi.unit_price), 2) AS revenue
FROM orders o
JOIN order_items oi ON oi.order_id = o.id
WHERE o.status <> 'cancelled';
```

The join produces one row per **order line**, so an order with three lines appears three times. `count(*)` therefore counts 331 lines, not orders. Counting the orders themselves needs `count(DISTINCT o.id)`, which gives 194. This is **fan-out**: a join multiplies the rows on the "one" side by the number of matches on the "many" side, and every aggregate over that side is inflated accordingly.

The rule of thumb: after a join, ask "what does one row represent now?" Here it's one order line, so `sum(oi.quantity)` is correct (each line's quantity appears once), but anything about orders or customers needs DISTINCT or a different query.

> [!WARNING]
> `sum(DISTINCT x)` is **not** a fan-out fix. It removes duplicate *values*, not duplicate rows: ten different books that all cost 14.99 would be added only once. Try `SELECT sum(price), sum(DISTINCT price) FROM books;` — 1533.91 vs 441.34. When a join inflates a sum, restructure the query (aggregate before joining, using techniques from the Subqueries and CTEs chapter) instead.

```exercise
c6-revenue-2024
```

> [!KEY]
> - `count(*)` counts rows; `count(col)` counts non-NULL values; `count(DISTINCT col)` counts different values.
> - `sum`, `avg`, `min`, `max` ignore NULLs, so `avg(x)` divides by `count(x)`, not `count(*)`.
> - Over zero rows, `count` gives 0 but `sum`/`avg`/`min`/`max` give NULL; use `total()` or `coalesce(sum(x), 0)` for a zero.
> - `min`/`max` work on text and ISO dates; `group_concat`/`string_agg` build lists — put ORDER BY inside the call.
> - After a join, know what one row represents: count the "one" side with `count(DISTINCT ...)`, and never use `sum(DISTINCT ...)` to undo fan-out.
