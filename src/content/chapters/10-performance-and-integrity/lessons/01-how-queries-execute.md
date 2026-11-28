SQL is declarative: you describe the rows you want, and the database decides how to fetch them. That's a gift — you don't write loops — but it also means two queries that look equally simple can take one millisecond or ten seconds, depending on choices the database made without telling you.

This chapter is about seeing and influencing those choices. It starts with the most important skill: asking the database **how** it intends to run a query, and reading the answer.

Think of a satnav. You type a destination (your query). The route planner looks at the map and what it knows about traffic (the schema, indexes and statistics) and picks a route (the plan). Then you drive it (execution). If the trip is slow, you don't blame the destination — you look at the route.

## Three stages: parse, plan, execute

Every statement goes through the same pipeline:

1. **Parse.** The SQL text is split into tokens and checked against the grammar, then every table and column name is resolved against the schema. Syntax errors and "no such column" errors come from this stage, before any data is touched.
2. **Plan.** The **query planner** (or optimiser) considers different ways to produce the result: read the whole table or use an index? In a join, which table first? Sort the rows, or read them from an index that is already in order? It estimates the cost of each option and picks the cheapest one it finds.
3. **Execute.** SQLite compiles the chosen plan into a small program of bytecode instructions and runs it, handing back rows one at a time.

You rarely care about stage 1 or 3 when tuning. Stage 2 is where a query becomes fast or slow, and SQLite will show you its decision.

## EXPLAIN QUERY PLAN

Put `EXPLAIN QUERY PLAN` in front of any statement. Instead of running it, SQLite returns a description of the plan:

```sql
EXPLAIN QUERY PLAN
SELECT ...;
```

The result has four columns — `id`, `parent`, `notused` and `detail`. The first two link the lines into a tree for subqueries; **`detail` is the one you read.** Start with a lookup by primary key:

```sql run
EXPLAIN QUERY PLAN
SELECT title, price
FROM books
WHERE id = 42;
```

`SEARCH books USING INTEGER PRIMARY KEY (rowid=?)` means SQLite jumps straight to the one row with that id, like opening a book at a known page. Now filter on a column with no index — and then give it one:

```sql run
-- 1. Run this as it is.
-- 2. Delete the "--" at the start of the next line and run it again.
-- CREATE INDEX IF NOT EXISTS idx_books_author ON books(author_id);
EXPLAIN QUERY PLAN
SELECT title, price
FROM books
WHERE author_id = 3;
```

The first run says `SCAN books`: read all 60 rows and test each one. After you create the index, the plan becomes `SEARCH books USING INDEX idx_books_author (author_id=?)`: find the matching entries in the index, then fetch just those rows. The playground keeps your index until you press **Reset** — to see the SCAN again, press Reset or run `DROP INDEX idx_books_author;`.

The visualiser shows the same query planned with and without an index, so you can compare the work each plan does:

```widget
query-plan
```

## A small vocabulary

You'll meet the same phrases again and again:

| `detail` says | What it means |
|---|---|
| `SCAN t` | Read every row of `t`. Fine for small tables, costly for big ones. |
| `SEARCH t USING INTEGER PRIMARY KEY (rowid=?)` | Jump directly to rows by primary key. |
| `SEARCH t USING INDEX i (col=?)` | Look up matching entries in index `i`, then fetch each row from the table. |
| `SEARCH t USING COVERING INDEX i (...)` | The index alone holds every column the query needs — the table isn't touched at all. |
| `SCAN t USING COVERING INDEX i` | Read the whole index instead of the table, because it's smaller or already in the right order. |
| `USE TEMP B-TREE FOR ORDER BY` (or `GROUP BY`, `DISTINCT`) | Build a temporary sorted structure — an extra sorting step. |
| `CORRELATED SCALAR SUBQUERY` | A subquery that runs again for every outer row. |
| `AUTOMATIC COVERING INDEX` | SQLite builds a throwaway index for this one query — a hint that a permanent one would help. |

The verbs to watch are **SCAN** and **SEARCH**. On a big table, a SCAN where you expected a SEARCH is the most common cause of a slow query.

Indexes also appear when you didn't create any. Ask for a customer by email:

```sql run
EXPLAIN QUERY PLAN
SELECT first_name, last_name
FROM customers
WHERE email = 'sara.brown@example.com';
```

The plan uses `sqlite_autoindex_customers_1`. The `email` column is declared UNIQUE, and SQLite enforces uniqueness by keeping an index on it — so that index is available for lookups too.

```exercise
c10-list-indexes
```

## Sorting and grouping cost extra steps

Plans don't only describe how rows are found. They also show work done *afterwards*:

```sql run
EXPLAIN QUERY PLAN
SELECT category_id, COUNT(*) AS n
FROM books
GROUP BY category_id
ORDER BY n DESC;
```

Three lines: scan the books, build a temporary B-tree to group them by category, then build another to sort the groups by count. Temporary B-trees are fine for 60 rows. On millions of rows they mean sorting large amounts of data — sometimes on disk — and an index that already holds the rows in the right order can remove that step entirely. You'll see that in the next lesson.

## Reading a join plan

SQLite runs joins as **nested loops**: for each row of the first (outer) table, find the matching rows in the next (inner) one. In the plan, the outer loop is listed first:

```sql run
-- Run it, then uncomment the next line and run again.
-- CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id);
EXPLAIN QUERY PLAN
SELECT c.first_name, o.order_date
FROM orders o
JOIN customers c ON c.id = o.customer_id
WHERE c.city = 'Austin';
```

Without the index the plan is `SCAN o`, then `SEARCH c USING INTEGER PRIMARY KEY`: walk all 220 orders and look up each order's customer by id — the only fast path available. With an index on `orders.customer_id`, the planner **reverses the join**: `SCAN c`, then `SEARCH o USING INDEX idx_orders_customer`. Now it reads the 50 customers, keeps the 7 in Austin, and fetches only their orders. Same query, same result, different route — because the map changed.

The order you write tables in FROM doesn't decide the join order; the planner does. That's why reading the plan, not the SQL, tells you what really happens.

> [!WARNING]
> The wording of EXPLAIN QUERY PLAN output changes between SQLite versions (newer versions add lines such as `BLOOM FILTER ON`), and other databases use completely different formats. Read plans to understand a query; don't write code that parses them.

## Statistics and ANALYZE

To compare plans, the planner estimates how many rows each step will produce. Without information it uses rules of thumb, such as "an equality test on an indexed column matches about 10 rows". The `ANALYZE` command measures the real data and stores statistics in an internal table called `sqlite_stat1`:

```sql
CREATE INDEX idx_books_author ON books(author_id);
ANALYZE;
SELECT * FROM sqlite_stat1 WHERE tbl = 'books';
-- books | idx_books_author | 60 3
```

`60 3` means the table has 60 rows and each `author_id` value matches about 3 of them. With accurate numbers the planner can tell a selective index (few rows per value) from a useless one (thousands of rows per value). You don't need ANALYZE for the bookstore — it matters on large tables whose data distribution changes over time.

> [!DIALECT]
> **PostgreSQL** uses `EXPLAIN` to show the plan with cost estimates and `EXPLAIN ANALYZE` to actually run the query and report real row counts and timings; autovacuum refreshes statistics automatically. **MySQL** has `EXPLAIN` and, from 8.0.18, `EXPLAIN ANALYZE`; statistics are refreshed with `ANALYZE TABLE`. **SQL Server** shows graphical execution plans in its tools (or `SET SHOWPLAN_XML ON`) and maintains statistics automatically, with `UPDATE STATISTICS` for manual refreshes.

> [!PERF]
> After loading or deleting a large share of a table's rows, refresh the statistics (`ANALYZE`, or `PRAGMA optimize` in SQLite). Stale statistics are a classic reason a query that was fast last month suddenly picks a bad plan.

> [!KEY]
> - Every query is parsed, planned, then executed; the **plan** decides whether it is fast.
> - `EXPLAIN QUERY PLAN` shows the plan without running the query — read the `detail` column.
> - **SCAN** reads every row; **SEARCH** uses the primary key or an index to jump to matching rows. A **covering** index answers the query without touching the table.
> - `USE TEMP B-TREE` means an extra sort for ORDER BY, GROUP BY or DISTINCT.
> - In joins, the first line is the outer loop; the planner, not your FROM clause, chooses the order.
> - `ANALYZE` gives the planner real statistics to choose between plans.
