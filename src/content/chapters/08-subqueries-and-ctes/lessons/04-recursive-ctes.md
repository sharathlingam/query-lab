Some data is shaped like a tree. Every employee has a manager, who has a manager, up to the CEO. Every category can have a parent: Web Development sits inside Programming, which sits inside Technology. Questions such as "everyone who reports to Martin, at any level" or "the full path of each category" have no fixed depth, so no fixed number of self-joins can answer them.

A **recursive CTE** solves this by referring to *itself*: it finds some starting rows, then repeatedly finds the rows connected to the ones it just found, until there are no more. The same trick also *generates* rows from nothing, such as the numbers 1 to 10 or every day in a month.

## Anatomy

```sql
WITH RECURSIVE name(col1, col2, ...) AS (
  -- 1. Anchor member: the starting rows. Runs once.
  SELECT ...
  UNION ALL
  -- 2. Recursive member: refers to name. Runs again and again.
  SELECT ... FROM name JOIN ... WHERE <stop condition>
)
SELECT ... FROM name;
```

How the database evaluates it:

1. Run the **anchor**. Its rows become the first batch, the *working table*, and are added to the result.
2. Run the **recursive member**, where `name` means *only the rows from the previous batch*. Its output becomes the next batch, which is also added to the result.
3. Repeat step 2 until a batch comes back **empty**. Then stop.

Step through it on a small version of the employee hierarchy:

```widget
recursive-cte
```

## Counting from 1 to 10

The simplest recursive CTE generates numbers. The anchor produces 1; each round adds one to the previous row; the WHERE clause stops it.

```sql run
WITH RECURSIVE counter(n) AS (
  SELECT 1
  UNION ALL
  SELECT n + 1 FROM counter WHERE n < 10
)
SELECT n FROM counter;
```

The column list `counter(n)` names the CTE's columns. When the batch containing 10 is processed, `n < 10` is false, the recursive member returns nothing, and the recursion ends. Notice the test is applied to the *previous* row: change it to `n <= 10` and you get 11 rows. Change `n + 1` to `n * 2` and you get powers of two.

## Generating a calendar

Swap numbers for dates and you get a date series, one row per day. Reports need this whenever "days with no sales" must still appear as a row:

```sql run
WITH RECURSIVE calendar(day) AS (
  SELECT '2024-12-01'
  UNION ALL
  SELECT date(day, '+1 day') FROM calendar WHERE day < '2024-12-31'
)
SELECT
  day,
  substr('SunMonTueWedThuFriSat', 1 + 3 * strftime('%w', day), 3) AS weekday,
  strftime('%w', day) IN ('0', '6')                                AS is_weekend
FROM calendar;
```

31 rows, one per day of December 2024. Because ISO dates compare correctly as text, `day < '2024-12-31'` is a safe stop condition. You can LEFT JOIN a series like this to your sales data so that empty days show up with zeros, instead of being silently missing.

```exercise
c8-month-starts
```

## Walking the employee hierarchy

The anchor finds the CEO (the employee with no manager). The recursive member joins `employees` to the previous batch to find *their* direct reports, carrying along a depth counter and a path string:

```sql run
WITH RECURSIVE chain(id, name, title, depth, path) AS (
  SELECT id, name, title, 0, name
  FROM employees
  WHERE manager_id IS NULL
  UNION ALL
  SELECT e.id, e.name, e.title, c.depth + 1, c.path || ' > ' || e.name
  FROM employees AS e
  JOIN chain AS c ON e.manager_id = c.id
)
SELECT depth, path, title
FROM chain
ORDER BY path;
```

Round 1 finds the three people who report to Helena Cruz, round 2 finds their reports, and round 3 reaches the sales associates and pickers. Round 4 finds nobody, so the recursion stops: four levels in all. Sorting by `path` lists everyone directly under their manager, like an org chart.

To start from someone other than the CEO, change the anchor: `WHERE id = 3` gives Yuki Tanaka's part of the tree.

```exercise
c8-martin-team
```

## Category paths

The `categories` table uses the same pattern: `parent_id` points to the parent category. Build the full breadcrumb for every category, then use it like any other table:

```sql run
WITH RECURSIVE category_path(id, path, level) AS (
  SELECT id, name, 1
  FROM categories
  WHERE parent_id IS NULL
  UNION ALL
  SELECT c.id, cp.path || ' > ' || c.name, cp.level + 1
  FROM categories AS c
  JOIN category_path AS cp ON c.parent_id = cp.id
)
SELECT b.title, cp.path
FROM books AS b
JOIN category_path AS cp ON cp.id = b.category_id
ORDER BY cp.path, b.title;
```

The Web Development books now show `Technology > Programming > Web Development`, however many levels deep the tree grows.

## Making sure it stops

A recursive CTE ends only when a round produces **no new rows**. If every round always produces at least one row, it never ends:

```sql
-- Don't run this: there's no stop condition.
WITH RECURSIVE forever(n) AS (
  SELECT 1
  UNION ALL
  SELECT n + 1 FROM forever
)
SELECT COUNT(*) FROM forever;
```

`COUNT(*)` needs every row, and there's always another one, so the query runs until something stops it. (Query Lab cancels any query that runs longer than 4 seconds, so a mistake like this won't freeze your browser.) Two safety nets:

```sql run
WITH RECURSIVE forever(n) AS (
  SELECT 1
  UNION ALL
  SELECT n + 1 FROM forever
)
SELECT n FROM forever LIMIT 5;
```

- **A LIMIT on the outer query.** SQLite produces recursive rows on demand, so it stops as soon as the outer query has the 5 rows it asked for. This is a seatbelt, not a design: it works here because nothing needs the full result first.
- **A depth limit in the recursive member**, such as `WHERE depth < 20`. This is the reliable guard for hierarchies whose data you don't fully trust.

### Cycles

Trees can be corrupted into loops: A reports to B, B to C, and C back to A. Graphs such as routes or links contain loops on purpose. With `UNION ALL`, a loop means the recursion revisits the same rows forever. `UNION` (without ALL) discards any row that's already in the result, so revisiting a row produces nothing new and the recursion ends:

```sql run db=empty
CREATE TABLE links (from_stop TEXT, to_stop TEXT);
INSERT INTO links VALUES ('A', 'B'), ('B', 'C'), ('C', 'A'), ('C', 'D');

WITH RECURSIVE reachable(stop) AS (
  SELECT 'A'
  UNION                      -- try UNION ALL with LIMIT 20 to see the loop
  SELECT l.to_stop
  FROM links AS l
  JOIN reachable AS r ON l.from_stop = r.stop
)
SELECT stop FROM reachable;
```

The result is A, B, C, D, and then it stops, even though C links back to A. But `UNION` only helps when repeated rows are *identical*. Add a `hops + 1` column and every revisit has a new hop count, so the rows never repeat and the loop is back. For that case, carry a path string and refuse to revisit: `WHERE instr(r.path, l.to_stop) = 0`.

> [!WARNING]
> Every recursive CTE needs a stop condition you can explain in one sentence: "stop at 2024-12-31", "stop when there are no more reports", "stop after 20 levels", "never revisit a stop". If you can't say it, the query may run forever on the wrong data.

> [!DIALECT]
> PostgreSQL and MySQL require the word `RECURSIVE`; SQL Server and Oracle don't accept it and just use `WITH`. SQLite accepts both forms. Engines also add their own guards: SQL Server stops after 100 levels unless you set `OPTION (MAXRECURSION n)`, MySQL stops at `cte_max_recursion_depth` (default 1000), and PostgreSQL 14+ offers a `CYCLE` clause that detects loops for you.

> [!KEY]
> - A recursive CTE is an **anchor** (starting rows) plus a **recursive member** that refers to the CTE, combined with `UNION ALL`.
> - Each round sees only the previous round's rows; recursion stops when a round returns nothing.
> - Use it to walk hierarchies (employees, categories), to build paths and depths, and to generate number or date series.
> - Always have a stop condition; an outer LIMIT or a depth cap are useful safety nets.
> - `UNION` instead of `UNION ALL` drops duplicate rows, which breaks simple cycles; track a path for anything more complex.
