A single number for the whole table only goes so far. The questions people actually ask are "per" questions: books **per** category, revenue **per** month, orders **per** customer. GROUP BY answers them. It splits the rows into groups that share the same value, then runs each aggregate once per group, so you get one summary row per group instead of one for the whole table.

A good picture is sorting a pile of receipts into envelopes by month, then writing the total on the front of each envelope. The envelopes are the groups; the number on each one is the aggregate.

```sql
SELECT grouping_column, ..., AGG(...)
FROM ...
WHERE ...                -- optional: filter rows first
GROUP BY grouping_column, ...
ORDER BY ...;            -- optional: sort the summary rows
```

## One group per value

Group the books by their category and summarise each group:

```sql run
SELECT category_id,
       count(*)   AS books,
       min(price) AS cheapest,
       max(price) AS priciest
FROM books
GROUP BY category_id
ORDER BY category_id;
```

Sixty books go in, twelve rows come out: one for every distinct `category_id`. Inside each row, `count`, `min` and `max` only see that category's books. Remove `ORDER BY category_id` and run it again: the rows may still look sorted, but that's a side effect of how SQLite happens to group, not a promise. If the order matters, say so with ORDER BY.

## Grouping after a join

IDs aren't much of a report. To show category **names**, join `categories` first and group the joined rows:

```sql run
SELECT c.name               AS category,
       count(*)             AS books,
       round(avg(b.price), 2) AS avg_price
FROM books b
JOIN categories c ON c.id = b.category_id
GROUP BY c.id, c.name
ORDER BY books DESC, category;
```

Notice the query groups by `c.id, c.name`, not just the name. Category names happen to be unique here, but in general two different things can share a name (two customers called Ava Brown, say). Grouping by the key keeps them apart; adding the name to GROUP BY lets you display it.

You can sort by an aggregate. `ORDER BY books DESC` uses the alias; `ORDER BY count(*) DESC` would work too. Several categories have the same number of books, so the second sort key, `category`, decides between them — without it, tied rows could come back in any order.

Joins can go as deep as the question needs. Revenue per author takes four tables: authors → books → order lines → orders (to skip cancelled ones):

```sql run
SELECT a.name                                 AS author,
       count(DISTINCT o.id)                   AS orders,
       sum(oi.quantity)                       AS units,
       round(sum(oi.quantity * oi.unit_price), 2) AS revenue
FROM authors a
JOIN books b        ON b.author_id = a.id
JOIN order_items oi ON oi.book_id = b.id
JOIN orders o       ON o.id = oi.order_id
WHERE o.status <> 'cancelled'
GROUP BY a.id, a.name
ORDER BY revenue DESC, author;
```

Each joined row is one order line, so `sum(oi.quantity)` is correct, while orders need `count(DISTINCT o.id)` — an order containing two books by the same author would otherwise count twice. Authors whose books never sold vanish, because the inner joins find no rows for them. To keep them with zero, you'd start from `authors` and use LEFT JOINs.

## Grouping by several columns, or by an expression

List more than one column in GROUP BY and you get one group per **combination** of values. You can also group by a calculated expression. `strftime('%Y', order_date)` pulls the year out of a date (the Scalar Functions chapter covers date functions in full; `'%Y-%m'` gives year and month):

```sql run
SELECT strftime('%Y', order_date) AS year,
       status,
       count(*) AS orders
FROM orders
GROUP BY year, status
ORDER BY year, status;
```

Each row is one (year, status) pair that actually occurs. 2023 has no `pending` row because no 2023 order is still pending: GROUP BY only produces groups for combinations that exist in the data, never empty ones.

SQLite lets you write `GROUP BY year` using the SELECT alias. That's convenient, but repeat the expression (`GROUP BY strftime('%Y', order_date)`) if the query must also run on SQL Server, which doesn't allow SELECT aliases in GROUP BY.

```exercise
c6-monthly-orders-2024
```

## NULL gets its own group

Three books are self-published and have a NULL `publisher_id`. When you group by that column, they aren't dropped and they aren't scattered: all the NULLs land together in **one** group.

```sql run
SELECT publisher_id, count(*) AS books
FROM books
GROUP BY publisher_id
ORDER BY publisher_id;
```

That's a little surprising, since `NULL = NULL` isn't true in a WHERE clause. For grouping (and for DISTINCT), SQL treats NULLs as "not distinct from each other", so they share a bucket. The first row, with a NULL id and 3 books, is that bucket. If you don't want it, filter it out in WHERE with `publisher_id IS NOT NULL`.

```exercise
c6-city-headcount
```

## The golden rule: grouped or aggregated

Once rows are grouped, each output row stands for a whole group. So every column in SELECT must be one of:

- a column (or expression) listed in **GROUP BY** — it has one value per group by definition, or
- wrapped in an **aggregate** — which turns the group's many values into one.

Anything else is ambiguous. A category has several titles; which one should its summary row show? Most databases refuse to guess. SQLite doesn't refuse — it picks one:

```sql run
-- title is neither grouped nor aggregated: SQLite shows an arbitrary one
SELECT category_id, title, count(*) AS books
FROM books
GROUP BY category_id;
```

Here `title` comes from whichever row SQLite happened to use for each group — it means nothing. There is one special case:

```sql run
-- with a single max() or min(), the bare column comes from that row
SELECT category_id, title, max(price) AS priciest
FROM books
GROUP BY category_id;
```

This looks better: SQLite documents that with exactly one `min()` or `max()`, bare columns come from the row holding that value. But category 4 has **two** books at 9.99, and you silently get one of them. Add a second aggregate such as `min(price)` and SQLite may take the title from either one's row.

> [!WARNING]
> A bare column (neither grouped nor aggregated) never raises an error in SQLite, so a typo like `SELECT customer_id, city, sum(...) ... GROUP BY customer_id` "works" and shows a random city. Treat every bare column as a bug unless you are deliberately using the min/max special case — and even then, remember it won't port to other databases.

> [!DIALECT]
> PostgreSQL rejects bare columns: *column "books.title" must appear in the GROUP BY clause or be used in an aggregate function*. SQL Server and Oracle raise similar errors, and MySQL does too under its default `ONLY_FULL_GROUP_BY` mode. One relaxation: PostgreSQL and MySQL accept a column that is fully determined by a grouped primary key, so `GROUP BY c.id` lets you select `c.name`.

## Subtotals and grand totals

Reports often want a "Total" line under the groups. Some databases do that with `GROUP BY ROLLUP(...)`. SQLite doesn't have ROLLUP, but you can glue a grand-total row onto the grouped rows with `UNION ALL` (from the Multi-Table Queries chapter):

```sql
SELECT status, count(*) AS orders FROM orders GROUP BY status
UNION ALL
SELECT 'ALL STATUSES', count(*) FROM orders;
```

> [!DIALECT]
> PostgreSQL, SQL Server and Oracle support `GROUP BY ROLLUP(status)`, and MySQL spells it `GROUP BY status WITH ROLLUP`. Both add subtotal rows with NULL in the rolled-up column. PostgreSQL and SQL Server also have `CUBE` and `GROUPING SETS`.

> [!PERF]
> To group, the database has to bring equal values together, usually by sorting the rows or building a temporary lookup table. On large tables an index on the grouping column lets it read rows already in order and skip that step. Filtering in WHERE first means fewer rows to group, which helps far more.

> [!KEY]
> - GROUP BY produces **one row per distinct value** (or combination of values) and runs each aggregate once per group.
> - Group by keys (`c.id`) plus the columns you want to display (`c.name`), so different things with the same name stay separate.
> - You can group by expressions like `strftime('%Y-%m', order_date)`; only combinations that exist in the data appear.
> - All NULLs in a grouping column fall into **one** group.
> - Every selected column must be grouped or aggregated. SQLite allows bare columns and returns an arbitrary value — other databases raise an error.
> - Output order is not guaranteed: use ORDER BY, with a tie-breaker.
