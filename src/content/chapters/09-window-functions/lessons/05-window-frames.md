Every window function you've written has quietly used a **frame**: the exact set of rows, relative to the current row, that the function looks at. With `OVER ()` the frame was the whole result. With ORDER BY it was "from the start up to the current row (and its peers)". You've accepted the defaults so far. This lesson is about choosing the frame yourself.

That unlocks a new family of questions. "What's the average of the last three months?" (a moving average). "What's left to sell after this month?" "How does this book compare with the *other* books in its category?" Each one is the same idea: slide a frame of a chosen shape along the ordered rows.

Picture a ruler laid along the ordered rows. PARTITION BY decides which rows are on the ruler, ORDER BY lines them up, and the frame is a sliding window of glass you move along it — only the rows under the glass count.

## The syntax

The frame goes after ORDER BY inside OVER:

```sql
OVER (
  PARTITION BY ...
  ORDER BY ...
  { ROWS | RANGE | GROUPS } BETWEEN start AND end
  [ EXCLUDE { NO OTHERS | CURRENT ROW | GROUP | TIES } ]
)
```

`start` and `end` are each one of:

| Bound | Meaning |
|---|---|
| `UNBOUNDED PRECEDING` | the first row of the partition |
| `n PRECEDING` | *n* units before the current row |
| `CURRENT ROW` | the current row |
| `n FOLLOWING` | *n* units after the current row |
| `UNBOUNDED FOLLOWING` | the last row of the partition |

The shorthand `ROWS UNBOUNDED PRECEDING` means `ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`. What a "unit" is depends on the frame type.

```widget
window-frame
```

## ROWS, RANGE and GROUPS

- **ROWS** counts physical rows. `1 PRECEDING` is the one row just before this one.
- **RANGE** works on the ORDER BY *value*. `2 PRECEDING` means "rows whose value is at most 2 less than mine". Ties (peers) are always in or out together.
- **GROUPS** counts *groups of peers*. `1 PRECEDING` means "the previous distinct value, and everything tied with it".

The Mystery category has prices 12.99, 14.99, 14.99, 16.99, 16.99 and 18.99, so the three types give visibly different answers:

```sql run
SELECT title,
       price,
       COUNT(*) OVER (ORDER BY price, id ROWS   BETWEEN 1 PRECEDING AND CURRENT ROW) AS rows_n,
       COUNT(*) OVER (ORDER BY price     RANGE  BETWEEN 2 PRECEDING AND CURRENT ROW) AS range_n,
       COUNT(*) OVER (ORDER BY price     GROUPS BETWEEN 1 PRECEDING AND CURRENT ROW) AS groups_n
FROM books
WHERE category_id = 5
ORDER BY price, id;
```

- `rows_n` is never more than 2: this row and the one before it.
- `range_n` for *Seven Keys to Ashford* (16.99) is 4: every book priced from 14.99 to 16.99, including the tied *A Quiet Poison*, which comes *after* it in the output.
- `groups_n` for the same book is also 4: its own price group plus the previous price group (14.99).

Change `2 PRECEDING` to `4 PRECEDING` in the RANGE column and run it again: now the window stretches $4 down the price scale.

## Moving averages

A moving average smooths a jumpy series by averaging each value with its neighbours. Monthly revenue swings wildly, so a three-month trailing average is easier to read:

```sql run
WITH monthly AS (
  SELECT strftime('%Y-%m', o.order_date) AS month,
         SUM(oi.quantity * oi.unit_price) AS revenue
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.id
  WHERE o.status <> 'cancelled'
    AND o.order_date >= '2024-01-01'
  GROUP BY month
)
SELECT month,
       ROUND(revenue, 2) AS revenue,
       ROUND(AVG(revenue) OVER (ORDER BY month
             ROWS BETWEEN 2 PRECEDING AND CURRENT ROW), 2) AS trailing_3,
       ROUND(AVG(revenue) OVER (ORDER BY month
             ROWS BETWEEN 1 PRECEDING AND 1 FOLLOWING), 2) AS centred_3,
       ROUND(SUM(revenue) OVER (ORDER BY month
             ROWS BETWEEN CURRENT ROW AND UNBOUNDED FOLLOWING), 2) AS still_to_come
FROM monthly
ORDER BY month;
```

Three frames, three questions:

- **`trailing_3`** — this month and the two before it. Only uses the past, so it's what you'd see on a live dashboard. January and February average fewer than three months because there's nothing earlier in the frame (the WHERE removed 2023).
- **`centred_3`** — one month either side. Better for spotting trends in historical data because it doesn't lag behind, but it needs next month's figure.
- **`still_to_come`** — from this month to the end of the partition: the revenue remaining in the year from this month onwards.

```exercise
c9-moving-average
```

## Calendar-based windows with RANGE

ROWS counts rows, which goes wrong when rows are missing. A "last 7 days" total over daily sales with ROWS 6 PRECEDING really means "the last 7 *days that had sales*", which might span three weeks. RANGE with a numeric offset measures distance in *values*, so it respects the calendar — as long as the ORDER BY value is a number. Convert ISO dates to day numbers with `julianday()`:

```sql run
WITH daily AS (
  SELECT o.order_date AS day,
         SUM(oi.quantity * oi.unit_price) AS revenue
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.id
  WHERE o.status <> 'cancelled'
    AND o.order_date BETWEEN '2024-11-01' AND '2024-11-30'
  GROUP BY o.order_date
)
SELECT day,
       ROUND(revenue, 2) AS revenue,
       ROUND(SUM(revenue) OVER (ORDER BY day
             ROWS BETWEEN 6 PRECEDING AND CURRENT ROW), 2) AS last_7_rows,
       ROUND(SUM(revenue) OVER (ORDER BY julianday(day)
             RANGE BETWEEN 6 PRECEDING AND CURRENT ROW), 2) AS last_7_days
FROM daily
ORDER BY day;
```

On 12 November the two columns split. `last_7_rows` still includes 3, 5 and 6 November because they're among the previous six *rows*. `last_7_days` only reaches back to 6 November, six days earlier, which is the correct 7-day total.

> [!WARNING]
> RANGE with an `n PRECEDING` offset needs a single, **numeric** ORDER BY expression. If you order by the text column `order_date` itself, SQLite doesn't complain — it silently treats only rows with the *same* date as being in range, so your "7-day" total becomes a "same-day" total. Always convert dates with `julianday()` (or `unixepoch()`) first.

## Excluding rows from the frame

The optional EXCLUDE clause removes rows from an otherwise complete frame:

| Clause | Removes |
|---|---|
| `EXCLUDE NO OTHERS` | nothing (the default) |
| `EXCLUDE CURRENT ROW` | just the current row |
| `EXCLUDE GROUP` | the current row and all its peers |
| `EXCLUDE TIES` | the peers, but keeps the current row |

Its best-known use is "compare me with everyone else": the average of the *other* books in the category, so a book doesn't drag its own comparison towards itself.

```sql run
SELECT title,
       price,
       ROUND(AVG(price) OVER (PARTITION BY category_id), 2) AS avg_including_me,
       ROUND(AVG(price) OVER (PARTITION BY category_id
             ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING
             EXCLUDE CURRENT ROW), 2) AS avg_of_others,
       COUNT(*) OVER (PARTITION BY category_id ORDER BY price
             RANGE BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING
             EXCLUDE GROUP) AS books_at_other_prices
FROM books
WHERE category_id = 7
ORDER BY price, title;
```

The three 14.99 fantasy books see an average of 17.39 among the *other* five books, versus 16.99 when they include themselves. `books_at_other_prices` uses EXCLUDE GROUP to drop every book at the same price.

```exercise
c9-others-average
```

> [!DIALECT]
> SQLite (3.28+) and PostgreSQL (11+) support all three frame types, numeric RANGE offsets and EXCLUDE. MySQL 8 supports ROWS and RANGE — with date offsets written as `RANGE BETWEEN INTERVAL 6 DAY PRECEDING AND CURRENT ROW` — but not GROUPS or EXCLUDE. SQL Server supports ROWS fully, but RANGE only with `UNBOUNDED` and `CURRENT ROW` (no numeric offsets), and has no GROUPS or EXCLUDE.

> [!KEY]
> - The frame picks which rows, relative to the current row, a window function sees: `{ROWS | RANGE | GROUPS} BETWEEN start AND end`.
> - ROWS counts rows, RANGE measures distance in ORDER BY values, GROUPS counts groups of tied rows.
> - Moving averages: `ROWS BETWEEN 2 PRECEDING AND CURRENT ROW` (trailing) or `1 PRECEDING AND 1 FOLLOWING` (centred).
> - For calendar windows use RANGE over a numeric date such as `julianday(day)`, so missing days don't stretch the window.
> - `UNBOUNDED FOLLOWING` reaches the end of the partition; `EXCLUDE CURRENT ROW` compares a row with all the others.
