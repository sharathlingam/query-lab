"How many orders did we ship last month?" "Which customers joined more than two years ago?" "Which weekday is busiest?" Almost every business question has a date in it. To answer them you need to do arithmetic on dates, cut them into years, months and weekdays, and measure the gap between two of them.

## How SQLite stores dates

SQLite has no separate DATE type. Dates in the bookstore are TEXT in ISO-8601 form, `'YYYY-MM-DD'` (for example `'2024-03-28'`), and date-times look like `'2024-03-28 14:30:00'`. This format was chosen on purpose: because the largest unit comes first and every part is zero-padded, **sorting and comparing the text gives the same order as the calendar**. That's why `order_date >= '2024-01-01'` works without any functions at all.

The date functions read these strings, do calendar maths, and write a new string (or number) back out:

```sql
date(value, modifier, ...)        -- 'YYYY-MM-DD'
time(value, modifier, ...)        -- 'HH:MM:SS'
datetime(value, modifier, ...)    -- 'YYYY-MM-DD HH:MM:SS'
strftime(format, value, ...)      -- any format you describe
julianday(value, modifier, ...)   -- days since 4714 BC, as a REAL
unixepoch(value, modifier, ...)   -- seconds since 1970-01-01, as an INTEGER
timediff(a, b)                    -- the gap between two moments, as text
```

The `value` is a date string, a number, or the special word `'now'`:

```sql run
SELECT date('now') AS today, time('now') AS time_utc, datetime('now') AS now_utc,
       julianday('now') AS julian, unixepoch('now') AS unix_seconds;
```

`'now'` is the current moment **in UTC**, so your local clock may disagree by a few hours. It also changes every time you run the query, which is why exercises in this course always tell you which date to treat as "today".

## Moving dates with modifiers

After the value you can add any number of **modifiers**. They're applied left to right, each to the result of the previous one.

```sql run
SELECT
  date('2024-12-18', '+7 days')                             AS next_week,
  date('2024-12-18', '-1 month')                            AS month_ago,
  date('2024-12-18', 'start of month')                      AS month_start,
  date('2024-12-18', 'start of year')                       AS year_start,
  date('2024-12-18', 'start of month', '+1 month', '-1 day') AS month_end,
  date('2024-12-18', 'weekday 0')                           AS next_sunday,
  datetime('2024-12-18 09:00', '+90 minutes')               AS later;
```

- `'+N days'`, `'+N months'`, `'+N years'`, `'+N hours'`, `'+N minutes'` move forward; use `-` to go back.
- `'start of month'` and `'start of year'` snap back to the first day.
- `'weekday N'` moves *forward* to the next day whose weekday number is N (0 = Sunday ... 6 = Saturday). If the date is already that weekday, it stays put.
- Chaining `'start of month', '+1 month', '-1 day'` is the standard recipe for "last day of this month".

Change `2024-12-18` to `2024-02-10` and run it again: the month end becomes the 29th, because 2024 is a leap year.

### The month-end trap

Adding months to the 29th, 30th or 31st needs care:

```sql run
SELECT
  date('2024-01-31', '+1 month')                     AS overflow,
  date('2024-01-31', '+1 month', 'floor')            AS clamped,
  date('2024-01-31', 'start of month', '+1 month')   AS next_month_start;
```

> [!WARNING]
> `date('2024-01-31', '+1 month')` is **2024-03-02**, not February 29. SQLite first changes the month to produce "February 31", then rolls the extra two days over into March. Add `'floor'` after the month modifier to clamp to the last day of the month instead, or do month arithmetic from `'start of month'`. PostgreSQL, MySQL and SQL Server all clamp (they return February 29), so this difference also matters when you port queries.

## Formatting and extracting parts with `strftime()`

`strftime(format, value)` writes a date in any layout you describe with `%` codes:

| Code | Meaning | Example for 2024-12-18 |
|---|---|---|
| `%Y` | year | `2024` |
| `%m` | month, 01–12 | `12` |
| `%d` | day of month, 01–31 | `18` |
| `%H`, `%M`, `%S` | hour, minute, second | `00` |
| `%w` | day of week, 0 = Sunday ... 6 = Saturday | `3` |
| `%W` | week of year, 00–53 (weeks start on Monday) | `51` |
| `%j` | day of year, 001–366 | `353` |

```sql run
SELECT
  order_date,
  strftime('%d/%m/%Y', order_date) AS uk_style,
  strftime('%Y-%m', order_date)    AS year_month,
  strftime('%w', order_date)       AS weekday,
  strftime('%W', order_date)       AS week_of_year
FROM orders
LIMIT 5;
```

> [!NOTE]
> `strftime()` always returns **text**: `'2024'`, not the number 2024. That matters when you compare its result with a number, as the next lesson shows.

## Measuring the gap between dates

`julianday()` turns a date into a day count, so subtracting two of them gives the number of days between them. Treat 2025-01-01 as "today" here:

```sql run
SELECT
  id,
  order_date,
  julianday('2025-01-01') - julianday(order_date)                   AS days_ago,
  CAST(julianday('2025-01-01') - julianday(order_date) AS INTEGER)  AS whole_days,
  julianday('2024-12-18 18:00') - julianday('2024-12-17 06:00')     AS with_times
FROM orders
WHERE id >= 215;
```

For plain dates the difference is already a whole number. When times are involved it has a fraction (`1.5` days in the last column), and `CAST(... AS INTEGER)` drops it to count only *complete* days.

```exercise
c7-days-on-sale
```

### Ages and tenure in years

Dividing days by 365 is close, but leap years make it drift by a day every four years. For an exact "completed years" figure, subtract the years and then subtract 1 more if the anniversary hasn't happened yet this year:

```sql run
SELECT
  name,
  hire_date,
  CAST((julianday('2025-01-01') - julianday(hire_date)) / 365.25 AS INTEGER) AS approx_years,
  strftime('%Y', '2025-01-01') - strftime('%Y', hire_date)
    - (strftime('%m-%d', '2025-01-01') < strftime('%m-%d', hire_date))       AS exact_years,
  timediff('2025-01-01', hire_date)                                           AS tenure
FROM employees
ORDER BY hire_date;
```

The comparison in parentheses is 1 when the anniversary (month and day) is still to come, and 0 otherwise, so it can be subtracted directly. `timediff(a, b)` returns the gap as text in the form `+YYYY-MM-DD HH:MM:SS.SSS`: Helena Cruz has been with the company 9 years, 9 months and 30 days. It's good for display, less so for arithmetic.

## Grouping by month, week and weekday

Because `strftime()` can extract any part of a date, it makes a natural GROUP BY key. Use `%Y-%m` (not just `%m`) for monthly totals so that January 2023 and January 2024 stay separate.

```sql
SELECT strftime('%Y-%m', order_date) AS month, COUNT(*) AS orders
FROM orders
WHERE status <> 'cancelled'
GROUP BY month
ORDER BY month;
```

The same idea gives weekly totals with `strftime('%Y-%W', ...)` and weekday patterns with `strftime('%w', ...)`.

```exercise
c7-orders-by-weekday
```

> [!PERF]
> `WHERE strftime('%Y', order_date) = '2024'` has to run the function on every row. `WHERE order_date >= '2024-01-01' AND order_date < '2025-01-01'` gives the same rows, keeps the column bare, and can use an index on `order_date`. Prefer ranges for filtering; save `strftime()` for grouping and display.

> [!DIALECT]
> Every database has its own date functions. The ideas map across like this:
>
> | Task | SQLite | PostgreSQL | MySQL | SQL Server |
> |---|---|---|---|---|
> | Today | `date('now')` | `CURRENT_DATE` | `CURDATE()` | `CAST(GETDATE() AS date)` |
> | Add 7 days | `date(d, '+7 days')` | `d + INTERVAL '7 days'` | `DATE_ADD(d, INTERVAL 7 DAY)` | `DATEADD(day, 7, d)` |
> | Days between | `julianday(b) - julianday(a)` | `b - a` (two dates) | `DATEDIFF(b, a)` | `DATEDIFF(day, a, b)` |
> | Start of month | `date(d, 'start of month')` | `DATE_TRUNC('month', d)` | `DATE_FORMAT(d, '%Y-%m-01')` | `DATETRUNC(month, d)` (2022+) |
> | Year as a number | `CAST(strftime('%Y', d) AS INTEGER)` | `EXTRACT(YEAR FROM d)` | `YEAR(d)` | `YEAR(d)` |
>
> Unlike SQLite, those databases have real DATE and TIMESTAMP types, so the values aren't text.

> [!KEY]
> - SQLite stores dates as ISO-8601 text (`'YYYY-MM-DD'`), which sorts and compares correctly as plain text.
> - `date()`, `datetime()` and friends take modifiers such as `'+7 days'`, `'start of month'` and `'weekday 0'`, applied left to right.
> - Adding months to a month-end date overflows (`2024-01-31` + 1 month = `2024-03-02`); use `'floor'` or `'start of month'`.
> - Subtract two `julianday()` values for a difference in days; `CAST(... AS INTEGER)` keeps whole days.
> - `strftime()` extracts and formats parts (`%Y-%m`, `%w`, `%W`) and always returns text.
> - Filter with date ranges; use `'now'` for exploring, and a fixed date for anything repeatable.
