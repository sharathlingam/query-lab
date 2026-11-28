"How much have we sold so far this year?" "Which order was this customer's third?" "Has this month beaten every month before it?" These questions all depend on **order**: the answer for a row depends on the rows that came *before* it.

Adding ORDER BY inside OVER gives a window function a sense of sequence. Instead of looking at the whole partition, the function looks at the rows from the start of the partition **up to the current row**. `SUM` becomes a running total, `COUNT` becomes a running count, `MAX` becomes "the best so far".

Picture a bank statement: each line shows the transaction and the balance *after* it. The balance column is a running total, and it only makes sense because the lines are in date order.

## The syntax

```sql
SUM(amount) OVER (ORDER BY sort_column)
SUM(amount) OVER (PARTITION BY group_column ORDER BY sort_column)
```

The ORDER BY inside OVER decides the order the window *walks through the rows*. It does **not** sort the final output — for that you still need a normal ORDER BY at the end of the query. The two are independent, and forgetting the outer one is a common reason running totals "look scrambled".

## Running totals

Start from monthly revenue (non-cancelled orders), then add a running total and the best month so far:

```sql run
WITH monthly AS (
  SELECT strftime('%Y-%m', o.order_date) AS month,
         SUM(oi.quantity * oi.unit_price) AS revenue
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.id
  WHERE o.status <> 'cancelled'
  GROUP BY month
)
SELECT month,
       ROUND(revenue, 2) AS revenue,
       ROUND(SUM(revenue) OVER (ORDER BY month), 2) AS running_total,
       ROUND(MAX(revenue) OVER (ORDER BY month), 2) AS best_month_so_far
FROM monthly
ORDER BY month;
```

Each `running_total` is the previous one plus that month's revenue, ending at the two-year total of 11,293.35. `best_month_so_far` stays at February 2023's 787.77 until June 2024 finally beats it. Delete `ORDER BY month` from inside the first OVER and run again: without an order, the window is the whole partition again and every row shows the grand total.

> [!TIP]
> Text months like `'2024-03'` sort correctly because they are zero-padded and go from largest unit to smallest. That's one reason ISO dates (`YYYY-MM-DD`) are the right way to store dates as text.

```exercise
c9-running-revenue
```

## The default frame — and the tie surprise

So far "up to the current row" has behaved exactly as you'd expect. Now watch what happens when two rows have the **same** ORDER BY value. Here is a running count of orders in June 2023, when four orders arrived on the 8th:

```sql run
SELECT id,
       order_date,
       COUNT(*) OVER (ORDER BY order_date) AS running_count
FROM orders
WHERE order_date BETWEEN '2023-06-01' AND '2023-06-30'
ORDER BY order_date, id;
```

The count goes 1, 2, then **6, 6, 6, 6**, then 7. All four orders from 8 June report 6, as if they arrived simultaneously.

The reason is the **default frame**. When you write ORDER BY in a window and don't say which rows to include, SQL uses:

```sql
RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
```

RANGE works on *values*, not on row positions. "Up to the current row" means "up to and including every row with the same ORDER BY value as the current row". Rows that tie on the ORDER BY are called **peers**, and peers always share the same result under RANGE.

Sometimes that's what you want — "total orders up to and including this date" is a fair question. But if you wanted a row-by-row sequence, you have two fixes:

```sql run
SELECT id,
       order_date,
       COUNT(*) OVER (ORDER BY order_date)                         AS by_date,
       COUNT(*) OVER (ORDER BY order_date, id)                     AS with_tiebreaker,
       COUNT(*) OVER (ORDER BY order_date ROWS UNBOUNDED PRECEDING) AS rows_frame
FROM orders
WHERE order_date BETWEEN '2023-06-01' AND '2023-06-30'
ORDER BY order_date, id;
```

- **Add a tie-breaker** (`ORDER BY order_date, id`). With a unique sort key there are no peers, so RANGE and ROWS behave the same. This is the most reliable fix, because it also pins down *which* tied row comes first.
- **Switch to a ROWS frame** (`ROWS UNBOUNDED PRECEDING`). ROWS counts physical rows, so peers get different values — but the order *among* the peers is up to the database, so two runs could number them differently.

You'll learn the full frame syntax in the Window Frames lesson. For now, remember the rule.

> [!WARNING]
> A running total whose ORDER BY has ties will **jump** at the ties and repeat the same value on each tied row. It produces no error and looks plausible, which is what makes it dangerous. Whenever you write ORDER BY inside OVER, ask: *is this sort key unique?* If not, add a tie-breaker such as the primary key.

## Running totals per group

PARTITION BY and ORDER BY combine naturally: the running calculation restarts at the beginning of each partition. Here is each customer's order history, numbered, with their cumulative spend:

```sql run
SELECT o.customer_id,
       o.id AS order_id,
       o.order_date,
       ROUND(SUM(oi.quantity * oi.unit_price), 2) AS order_total,
       COUNT(*) OVER (PARTITION BY o.customer_id
                      ORDER BY o.order_date, o.id) AS order_number,
       ROUND(SUM(SUM(oi.quantity * oi.unit_price))
             OVER (PARTITION BY o.customer_id
                   ORDER BY o.order_date, o.id), 2) AS spent_so_far
FROM orders o
JOIN order_items oi ON oi.order_id = o.id
WHERE o.customer_id IN (7, 12)
  AND o.status <> 'cancelled'
GROUP BY o.id
ORDER BY o.customer_id, o.order_date, o.id;
```

The query groups line items into orders first (`GROUP BY o.id`), then the windows walk through each customer's orders in date order. Customer 12's numbering starts again at 1 and their spend starts again from zero. The `SUM(SUM(...))` is the "window over grouped data" trick from the previous lesson, now with an ORDER BY.

Remove `PARTITION BY o.customer_id` from both windows and run it again. The running numbers now continue across customers in date order, mixing their histories together.

```exercise
c9-customer-running-spend
```

> [!DIALECT]
> The default frame (`RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW` when ORDER BY is present) is standard SQL, so PostgreSQL, MySQL, SQL Server and Oracle all show the same tie behaviour. On SQL Server the default RANGE frame is also noticeably slower than ROWS for large running totals, so experienced SQL Server developers write `ROWS UNBOUNDED PRECEDING` explicitly — with a unique ORDER BY, the results are the same.

> [!PERF]
> Before window functions, running totals were written with a correlated subquery: for each row, sum every earlier row. That reads the table once *per row* — fine for 24 months, painful for a million orders. A window function sorts once and keeps a running sum as it walks the rows.

> [!KEY]
> - ORDER BY inside OVER turns aggregates into running calculations: running totals, running counts, best-so-far.
> - The ORDER BY inside OVER doesn't sort the output; add an outer ORDER BY.
> - With ORDER BY, the default frame is `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`: rows that tie on the sort key (peers) share one value.
> - Make the ORDER BY unique with a tie-breaker (e.g. `, id`) to get a true row-by-row sequence.
> - PARTITION BY + ORDER BY restarts the running calculation for each group.
