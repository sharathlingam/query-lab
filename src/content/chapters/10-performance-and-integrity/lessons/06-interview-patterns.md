SQL interviews, and real reporting work, keep returning to a small set of problem shapes. Once you recognise the shape, the query almost writes itself. This lesson collects the most common ones. Each follows the same format: the **problem**, a **query** that solves it on the bookstore data, and **why it works** — because interviewers care more about the reasoning than the syntax.

Everything here uses tools you already know: GROUP BY, subqueries, CTEs and window functions. The skill is in choosing and combining them.

## Top N per group

**Problem:** the most recent order of each customer (or the three best-selling books per category).

```sql
WITH ranked AS (
  SELECT o.*,
         ROW_NUMBER() OVER (PARTITION BY customer_id
                            ORDER BY order_date DESC, id DESC) AS rn
  FROM orders o
)
SELECT * FROM ranked WHERE rn = 1;
```

**Why it works:** ROW_NUMBER restarts at 1 in each partition, so `rn <= N` keeps exactly N rows per group, and the tie-breaker (`id DESC`) makes the choice deterministic. Say out loud how ties should behave: if tied rows should *all* be kept, use RANK or DENSE_RANK instead. You built this in the Window Functions chapter; in an interview, it's the first pattern to reach for.

## The second-highest value

**Problem:** the second-highest salary. Interviewers like it because there are several answers, each with a trap.

```sql run
SELECT
  (SELECT MAX(salary) FROM employees
   WHERE salary < (SELECT MAX(salary) FROM employees))           AS using_max,
  (SELECT DISTINCT salary FROM employees
   ORDER BY salary DESC LIMIT 1 OFFSET 1)                         AS using_offset,
  (SELECT salary FROM (SELECT salary,
                              DENSE_RANK() OVER (ORDER BY salary DESC) AS dr
                       FROM employees)
   WHERE dr = 2 LIMIT 1)                                         AS using_dense_rank;
```

**Why it works:** all three say 125,000. The MAX version finds the largest salary below the largest. The OFFSET version sorts distinct salaries and skips one. The DENSE_RANK version labels salary *levels*, so rank 2 is the second level even when the top salary is shared — and it generalises to "the Nth highest" and to "per department" with PARTITION BY.

The trap is ties. Change every `DESC` to `ASC` (and MAX to MIN, `<` to `>`) to ask for the second-*lowest* salary: two pickers both earn 36,000, so the answer is 41,000. Then delete `DISTINCT` from the OFFSET version — it now returns 36,000, the second *row* rather than the second *value*. ROW_NUMBER = 2 makes the same mistake.

```exercise
c10-second-highest-price
```

## Finding duplicates

**Problem:** a newsletter table collected the same email several times, sometimes in different letter case. Which emails are duplicated?

```sql run db=empty
CREATE TABLE newsletter_signups (
  id           INTEGER PRIMARY KEY,
  email        TEXT NOT NULL,
  name         TEXT,
  signed_up_at TEXT NOT NULL
);
INSERT INTO newsletter_signups (email, name, signed_up_at) VALUES
  ('ava.patel@example.com', 'Ava',       '2024-01-05'),
  ('leo.brown@example.com', 'Leo',       '2024-01-09'),
  ('Ava.Patel@example.com', 'Ava P.',    '2024-03-12'),
  ('mei.lin@example.com',   'Mei',       '2024-02-01'),
  ('leo.brown@example.com', 'Leo Brown', '2024-06-30'),
  ('ava.patel@example.com', 'Ava Patel', '2024-05-20');

SELECT lower(email)      AS email,
       COUNT(*)          AS copies,
       MIN(signed_up_at) AS first_seen,
       MAX(signed_up_at) AS last_seen
FROM newsletter_signups
GROUP BY lower(email)
HAVING COUNT(*) > 1
ORDER BY email;
```

**Why it works:** grouping by the value that *should* be unique collapses each set of duplicates into one group, and HAVING keeps only the groups with more than one row. Normalising the key (`lower(email)`) matters — otherwise `Ava.Patel@` and `ava.patel@` look different.

## Deduplicate, keeping the latest row

**Problem:** remove the duplicates, keeping the most recent signup for each email.

```sql run db=empty
CREATE TABLE newsletter_signups (
  id INTEGER PRIMARY KEY, email TEXT NOT NULL, name TEXT, signed_up_at TEXT NOT NULL
);
INSERT INTO newsletter_signups (email, name, signed_up_at) VALUES
  ('ava.patel@example.com', 'Ava', '2024-01-05'), ('leo.brown@example.com', 'Leo', '2024-01-09'),
  ('Ava.Patel@example.com', 'Ava P.', '2024-03-12'), ('mei.lin@example.com', 'Mei', '2024-02-01'),
  ('leo.brown@example.com', 'Leo Brown', '2024-06-30'), ('ava.patel@example.com', 'Ava Patel', '2024-05-20');

DELETE FROM newsletter_signups
WHERE id IN (
  SELECT id
  FROM (SELECT id,
               ROW_NUMBER() OVER (PARTITION BY lower(email)
                                  ORDER BY signed_up_at DESC, id DESC) AS rn
        FROM newsletter_signups)
  WHERE rn > 1
);

SELECT * FROM newsletter_signups ORDER BY id;
```

**Why it works:** ROW_NUMBER numbers each email's rows from newest (1) to oldest, and every row numbered 2 or more is a duplicate to delete. Window functions can't appear directly in a DELETE's WHERE, so the numbering lives in a subquery that returns ids. Run the inner SELECT on its own first — in real life, inside a transaction — to see exactly what will go. Afterwards, add a UNIQUE index on `lower(email)` so the duplicates can't come back.

## Gaps and islands

**Problem:** customer 35 orders often, but not every month. Find their *runs* of consecutive months with at least one order.

```sql run
WITH months AS (
  SELECT DISTINCT
         strftime('%Y-%m', order_date) AS month,
         CAST(strftime('%Y', order_date) AS INTEGER) * 12
       + CAST(strftime('%m', order_date) AS INTEGER) AS month_no
  FROM orders
  WHERE customer_id = 35
),
islands AS (
  SELECT month,
         month_no - ROW_NUMBER() OVER (ORDER BY month_no) AS island
  FROM months
)
SELECT MIN(month) AS run_start,
       MAX(month) AS run_end,
       COUNT(*)   AS months
FROM islands
GROUP BY island
ORDER BY run_start;
```

**Why it works:** turn each month into a plain number, then subtract its position in the sorted list. Inside a run of consecutive months both values go up by 1 each step, so their difference stays constant; after a gap, the month number jumps but the position doesn't, so the difference changes. That constant difference is an island id you can GROUP BY. The DISTINCT matters: two orders in the same month would otherwise get two positions and break the arithmetic. The same trick works for consecutive days with `julianday(day)`.

## Running totals

**Problem:** cumulative revenue, a customer's lifetime spend so far, a stock balance over time.

```sql
SUM(amount) OVER (PARTITION BY customer_id ORDER BY order_date, id)
```

**Why it works:** ORDER BY inside OVER makes the frame "from the start of the partition up to this row". The interview trap is ties: without a unique ORDER BY, the default RANGE frame gives tied rows the same running total. Mention it before they ask.

## Pivot with conditional aggregation, and year-over-year

**Problem:** compare each month of 2024 with the same month of 2023, side by side.

```sql run
WITH by_month AS (
  SELECT strftime('%m', o.order_date) AS month,
         SUM(oi.quantity * oi.unit_price) FILTER (WHERE o.order_date <  '2024-01-01') AS rev_2023,
         SUM(oi.quantity * oi.unit_price) FILTER (WHERE o.order_date >= '2024-01-01') AS rev_2024
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.id
  WHERE o.status <> 'cancelled'
  GROUP BY month
)
SELECT month,
       ROUND(rev_2023, 2) AS rev_2023,
       ROUND(rev_2024, 2) AS rev_2024,
       ROUND(100.0 * (rev_2024 - rev_2023) / rev_2023, 1) AS yoy_pct
FROM by_month
ORDER BY month;
```

**Why it works:** grouping by month *number* puts January 2023 and January 2024 in the same group, and each FILTER (or `SUM(CASE WHEN ... THEN ... END)` in databases without FILTER) sums only one year's rows into its own column. That's a **pivot**: values from rows (years) become columns. The same pattern turns order statuses into columns — `COUNT(*) FILTER (WHERE status = 'pending') AS pending, ...` — for any report with a fixed set of categories. An alternative for year-over-year is `LAG(revenue, 12) OVER (ORDER BY month)` on a monthly series without gaps.

## Customers who bought X but not Y

**Problem:** marketing wants customers who bought a Fantasy book but never a Science Fiction book (non-cancelled orders), to suggest one.

```sql run
SELECT c.id, c.first_name, c.last_name
FROM customers c
WHERE EXISTS (
        SELECT 1
        FROM orders o
        JOIN order_items oi ON oi.order_id = o.id
        JOIN books b        ON b.id = oi.book_id
        WHERE o.customer_id = c.id
          AND o.status <> 'cancelled'
          AND b.category_id = 7)          -- Fantasy
  AND NOT EXISTS (
        SELECT 1
        FROM orders o
        JOIN order_items oi ON oi.order_id = o.id
        JOIN books b        ON b.id = oi.book_id
        WHERE o.customer_id = c.id
          AND o.status <> 'cancelled'
          AND b.category_id = 6)          -- Science Fiction
ORDER BY c.id;
```

**Why it works:** "bought X but not Y" is a question about the customer's *whole history*, so it needs two independent existence checks, one positive and one negative. The common wrong answer joins to the order lines and writes `WHERE category_id = 7 AND category_id <> 6`: that tests each *line* separately, and every Fantasy line trivially isn't Science Fiction, so it returns everyone who bought Fantasy. `EXCEPT` is a neat alternative: the customer ids who bought Fantasy, EXCEPT those who bought Science Fiction.

```exercise
c10-bought-x-not-y
```

> [!TIP]
> In an interview, talk before you type: restate the problem, ask how ties and NULLs should behave, name the pattern ("this is top-N per group"), then write the query in steps with CTEs. A readable query with a stated assumption beats a clever one-liner that silently mishandles ties.

> [!KEY]
> - **Top N per group:** ROW_NUMBER in a CTE, `WHERE rn <= N` (RANK/DENSE_RANK if ties should be kept).
> - **Nth highest value:** DENSE_RANK = N, or DISTINCT + OFFSET — never a plain row number.
> - **Duplicates:** GROUP BY the key, `HAVING COUNT(*) > 1`; **dedupe** by deleting rows with ROW_NUMBER > 1.
> - **Gaps and islands:** value minus ROW_NUMBER is constant within a consecutive run.
> - **Pivot / year-over-year:** conditional aggregation (`FILTER` or `CASE`) turns row values into columns.
> - **X but not Y:** EXISTS AND NOT EXISTS (or EXCEPT), never a row-level `<>` filter.
