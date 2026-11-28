Reports are full of decisions. "If the stock is zero, say *Sold out*." "If there's no email, show the phone number instead." "Put pending orders first." In a programming language you'd write an `if` statement. In SQL you write an **expression** that makes the decision for each row: `CASE`, plus a small family of NULL-handling functions built for the most common decisions.

## Searched CASE

```sql
CASE
  WHEN condition1 THEN result1
  WHEN condition2 THEN result2
  ...
  ELSE fallback
END
```

SQL checks the WHEN conditions **from top to bottom** and returns the result of the **first** one that is true. Later conditions aren't even looked at. If none match, you get the ELSE value, or NULL if there is no ELSE. Because CASE is an expression, it can go anywhere a value can: SELECT, WHERE, ORDER BY, GROUP BY, even inside a function.

```sql run
SELECT
  title,
  price,
  CASE
    WHEN price < 15 THEN 'Budget'
    WHEN price < 30 THEN 'Standard'
    ELSE 'Premium'
  END AS price_band
FROM books
WHERE category_id IN (4, 11, 13)
ORDER BY price;
```

Notice the second condition is just `price < 30`, not `price >= 15 AND price < 30`. It doesn't need the lower bound: any book under 15 has already been caught by the first WHEN. That's why the **order of the WHENs matters**. Swap the first two lines and run it again: every book under 30 becomes "Standard", and "Budget" disappears.

## Simple CASE

When every condition compares the same expression with `=`, the **simple** form is shorter:

```sql run
SELECT
  id,
  status,
  CASE status
    WHEN 'pending'   THEN 'Awaiting dispatch'
    WHEN 'shipped'   THEN 'On its way'
    WHEN 'delivered' THEN 'Complete'
  END AS customer_message
FROM orders
WHERE customer_id = 3;
```

Customer 3 has two cancelled orders, and there's no WHEN for `'cancelled'` and no ELSE, so their message is NULL. Add `ELSE 'Cancelled'` before `END` to fix it.

> [!WARNING]
> Simple CASE compares with `=`, and `NULL = NULL` is not true. `CASE email WHEN NULL THEN 'missing' END` never matches anything. To test for NULL, use the searched form: `CASE WHEN email IS NULL THEN 'missing' END`.

## CASE in ORDER BY: custom sort orders

Alphabetical order rarely matches business priority. A support team wants pending orders first, then shipped, then delivered, then cancelled. Translate each status into a number with CASE and sort by that number:

```sql
ORDER BY
  CASE status
    WHEN 'pending'   THEN 1
    WHEN 'shipped'   THEN 2
    WHEN 'delivered' THEN 3
    ELSE 4
  END,
  order_date DESC
```

The CASE value isn't shown in the output; it only decides the order. Add further sort keys after it to break ties within each group.

```exercise
c7-status-order
```

## CASE inside aggregates: a pivot preview

Put CASE inside `SUM()` and each row contributes 1 or 0 depending on a condition. The result is counts *side by side in columns*, one row per group, which is called a **pivot**:

```sql run
SELECT
  strftime('%Y', order_date)                              AS year,
  COUNT(*)                                                AS orders,
  SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END)   AS delivered,
  SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END)   AS cancelled,
  round(100.0 * SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) / COUNT(*), 1) AS cancel_pct
FROM orders
GROUP BY year;
```

You did this in Chapter 6 with `COUNT(*) FILTER (WHERE status = 'delivered')`. Both produce the same numbers. The CASE version works in every database, including MySQL and SQL Server, which don't support FILTER. You can also sum values instead of 1s: `SUM(CASE WHEN status <> 'cancelled' THEN quantity END)` counts only units from orders that weren't cancelled.

```exercise
c7-stock-status
```

## COALESCE and IFNULL: replacing NULL

`COALESCE(a, b, c, ...)` returns the **first argument that isn't NULL**. It's the standard way to supply a default, and with several arguments it expresses a fallback chain: "email, or else phone, or else a placeholder".

`IFNULL(a, b)` is the two-argument version.

```sql run
SELECT
  id,
  first_name,
  city,
  COALESCE(city, 'Unknown')                   AS city_label,
  IFNULL(phone, '-')                          AS phone_label,
  COALESCE(email, phone, 'no contact')        AS best_contact
FROM customers
WHERE id IN (4, 8, 13, 25, 42);
```

Customer 4 has no email, so `best_contact` falls back to the phone. Customer 13 has neither and gets the placeholder.

> [!TIP]
> COALESCE is the clean fix for the `||` problem from the String Functions lesson: `first_name || ' (' || COALESCE(city, 'no city') || ')'` never turns NULL.

> [!DIALECT]
> `COALESCE` works everywhere. The two-argument shortcut has a different name in each database: `IFNULL()` in SQLite and MySQL, `ISNULL()` in SQL Server, `NVL()` in Oracle. PostgreSQL only has COALESCE.

## NULLIF: turning a value into NULL

`NULLIF(a, b)` does the reverse of COALESCE: it returns NULL if `a` equals `b`, and `a` otherwise. That's useful in two common situations.

**Safe division.** `x / NULLIF(y, 0)` turns a zero divisor into NULL, so the result is NULL instead of an error. **Ignoring placeholder values.** Aggregates skip NULLs, so `AVG(NULLIF(stock, 0))` averages only the books that are actually in stock:

```sql run
SELECT
  10 / 0                          AS plain_division,
  10 / NULLIF(0, 0)               AS safe_division,
  round(AVG(stock), 2)            AS avg_stock_all,
  round(AVG(NULLIF(stock, 0)), 2) AS avg_stock_in_stock
FROM books;
```

The first two columns are both NULL here, because SQLite already returns NULL when you divide by zero. Don't let that make you lazy:

> [!DIALECT]
> In PostgreSQL, SQL Server and Oracle, dividing by zero is an **error** that aborts the whole query (MySQL returns NULL with a warning). Writing `x / NULLIF(y, 0)` makes the query safe on every database and tells the next reader that a zero divisor was expected and handled.

`NULLIF` also cleans up empty strings: `NULLIF(trim(phone), '')` treats a blank phone number as missing, so `COALESCE` can then skip it.

## IIF: a compact two-way choice

`iif(condition, if_true, if_false)` is shorthand for `CASE WHEN condition THEN if_true ELSE if_false END`:

```sql run
SELECT
  title,
  stock,
  iif(stock = 0, 'Sold out', 'Available') AS availability
FROM books
WHERE category_id = 15;
```

> [!DIALECT]
> `IIF()` exists in SQLite and SQL Server. MySQL calls it `IF()`. PostgreSQL has neither; use CASE, which works everywhere.

## Putting them together

These functions combine naturally because each returns a value. A shipping label might use `COALESCE(city, 'Unknown')`. A stock report might use `CASE WHEN COALESCE(pages, 0) > 400 THEN 'Long read' END`. A profitability ratio might use `revenue / NULLIF(units, 0)`. When an expression grows hard to read, split it across lines and align the WHENs, as the examples above do.

> [!KEY]
> - Searched `CASE WHEN ... THEN ... END` returns the result of the **first** true condition; without ELSE, no match gives NULL.
> - Simple `CASE x WHEN value ...` compares with `=`, so it can't match NULL. Use `WHEN x IS NULL` instead.
> - CASE in ORDER BY creates custom sort orders; CASE inside `SUM()` builds pivot-style counts.
> - `COALESCE(a, b, ...)` returns the first non-NULL value; `IFNULL(a, b)` is the two-argument form.
> - `NULLIF(a, b)` returns NULL when `a = b`. Use it for safe division, `x / NULLIF(y, 0)`.
> - `iif(cond, a, b)` is a compact CASE with two outcomes.
