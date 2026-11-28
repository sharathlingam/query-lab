A bookstore runs on numbers: prices, discounts, tax, stock counts, percentages. The arithmetic operators `+ - * /` get you most of the way, but real reports also need rounding to cents, rounding *up* to whole boxes, remainders, absolute differences and clean percentages. That's what numeric functions are for.

## The toolkit

```sql
round(x [, digits])        -- round to the nearest value (default 0 decimals)
ceil(x), floor(x)          -- round up / down to a whole number (ceiling() also works)
trunc(x)                   -- chop off the decimals, toward zero
abs(x), sign(x)            -- distance from zero; -1, 0 or 1
x % y, mod(x, y)           -- remainder after division
pow(x, y), sqrt(x)         -- powers and square roots (power() also works)
ln(x), log(x), log(b, x)   -- natural log, base-10 log, log in base b
random()                   -- a random 64-bit integer
max(a, b, ...), min(a, b, ...)  -- largest / smallest of several values
```

## Rounding money

`round(x, n)` rounds to `n` decimal places. Leave `n` out to round to a whole number.

```sql run
SELECT
  title,
  price,
  round(price)             AS whole_dollars,
  round(price * 0.85, 2)   AS sale_price
FROM books
WHERE category_id = 12;
```

Without `round()`, `price * 0.85` produces values like `29.7415`, which nobody wants to see on an invoice. Change `0.85` to `0.7` (a 30% discount) and run it again.

Before you rely on rounding, know exactly what it does at the edges. (Paste any of these into the playground above to check.)

```sql
SELECT round(2.5);          -- 3.0   halves round away from zero
SELECT round(-2.5);         -- -3.0
SELECT round(0.125, 2);     -- 0.13
SELECT round(2.675, 2);     -- 2.67  (!)
SELECT typeof(round(7));    -- 'real': round() always returns a REAL
```

SQLite rounds halves **away from zero**, so 2.5 becomes 3 and -2.5 becomes -3. The surprise is `round(2.675, 2)`, which gives 2.67, not 2.68. Prices are stored as binary floating-point numbers, and 2.675 can't be stored exactly. The stored value is a hair below 2.675, so it rounds down. This is not a SQLite bug; every language that uses floating point does the same thing.

> [!WARNING]
> Round **once, at the end**. `round(price, 2) * quantity` and `round(price * quantity, 2)` can differ by a cent, and summing already-rounded values drifts further from the true total. Keep full precision while you calculate, and round only the value you display.

> [!DIALECT]
> In SQLite a negative `digits` is treated as 0: `round(123.456, -1)` is `123.0`. PostgreSQL, MySQL and SQL Server round to tens instead and return `120`. Databases also differ on halves for floating-point types: PostgreSQL's `round()` on a `double precision` value usually rounds halves to the nearest *even* number. Financial systems use exact `DECIMAL`/`NUMERIC` types to avoid binary rounding surprises; SQLite doesn't have one.

## Up, down, or just chop

`round()` goes to the *nearest* value. Sometimes you need a direction:

```sql run
SELECT x, ceil(x) AS ceil, floor(x) AS floor, trunc(x) AS trunc, round(x) AS round
FROM (SELECT 4.2 AS x UNION ALL SELECT 4.5 UNION ALL SELECT -4.2 UNION ALL SELECT -4.5);
```

- `ceil()` always goes **up** (toward positive infinity): `-4.2` becomes `-4`.
- `floor()` always goes **down**: `-4.2` becomes `-5`.
- `trunc()` simply drops the decimals, which means it moves **toward zero**: `-4.2` becomes `-4`.

For positive numbers `floor()` and `trunc()` agree; they only differ below zero. `ceil()` is the one you reach for when partial units must count as a whole one: 13 copies need 2 boxes of 12, not 1.

```exercise
c7-shipping-boxes
```

## Integer division and remainders

A recap from earlier chapters, because it bites everyone: when both sides of `/` are integers, SQLite does **integer division** and throws away the remainder.

```sql run
SELECT
  17 / 5        AS int_division,    -- 3
  17 % 5        AS remainder,       -- 2
  17 / 5.0      AS real_division,   -- 3.4
  -17 % 5       AS negative_rem,    -- -2: the sign follows the left side
  17.5 % 5      AS percent_op,      -- 2: % works on whole numbers only
  mod(17.5, 5)  AS mod_function;    -- 2.5
```

`%` gives the remainder. Together, `/` and `%` split a quantity into "full groups" and "left over": 17 copies are 3 full boxes of 5 with 2 left over.

> [!WARNING]
> SQLite's `%` operator converts both sides to integers first, so `17.5 % 5` is `2`, not `2.5`. If you need the remainder of decimal numbers, use `mod(17.5, 5)`.

## Differences, signs, powers and logs

`abs()` gives the size of a difference regardless of direction, and `sign()` tells you the direction: -1, 0 or 1. Some order lines were sold below list price; this shows how far below:

```sql run
SELECT
  oi.id,
  b.title,
  b.price,
  oi.unit_price,
  round(abs(oi.unit_price - b.price), 2) AS discount,
  sign(oi.unit_price - b.price)          AS direction
FROM order_items AS oi
JOIN books AS b ON b.id = oi.book_id
WHERE oi.unit_price <> b.price
LIMIT 6;
```

The scientific functions are there when you need them. `pow(1.05, 3)` is "5% growth, compounded three times", so `round(price * pow(1.05, 3), 2)` turns an 18.99 book into 21.98 after three yearly 5% increases.

```sql
SELECT pow(2, 10);       -- 1024.0
SELECT sqrt(144);        -- 12.0
SELECT log(1000);        -- 3.0   base-10 logarithm
SELECT log(2, 1024);     -- 10.0  logarithm in base 2
SELECT ln(exp(1));       -- 1.0   natural logarithm
```

> [!DIALECT]
> `log(x)` is the base-10 logarithm in SQLite and PostgreSQL, but the **natural** logarithm in MySQL and SQL Server. `ln(x)` is unambiguous where it exists. Check before porting a formula.

## Random numbers

`random()` returns a different large integer each time it's called. Two common tricks: roll a die with `abs(random()) % 6 + 1`, or pull a random sample with `ORDER BY random()`:

```sql
SELECT title FROM books ORDER BY random() LIMIT 3;
```

Every run returns different books. That's useful for spot-checking data, but never put `random()` in anything that must be repeatable, such as a report or a test.

## Several values in, the biggest out

With one argument, `max()` and `min()` are the aggregates you know. With **two or more** arguments they are scalar functions that compare values within the same row. That makes them perfect for caps and floors:

```sql run
SELECT
  title,
  stock,
  min(stock, 10)                    AS shown_on_website,  -- never advertise more than 10
  price,
  max(4.99, round(price * 0.1, 2))  AS shipping_fee       -- 10% of price, at least 4.99
FROM books
WHERE category_id = 13;
```

> [!WARNING]
> Multi-argument `max()` and `min()` return NULL if *any* argument is NULL: `max(1, NULL, 3)` is NULL. The aggregate `MAX(column)` ignores NULLs. Same name, different rule.

> [!DIALECT]
> PostgreSQL, MySQL, Oracle and SQL Server 2022+ call these `GREATEST()` and `LEAST()`. PostgreSQL's versions ignore NULL arguments; MySQL's return NULL like SQLite.

## Percentages

A percentage is a division, so integer division strikes again. What share of the catalogue is out of stock?

```sql run
SELECT
  COUNT(*) FILTER (WHERE stock = 0) * 100 / COUNT(*)                        AS wrong_pct,
  round(100.0 * COUNT(*) FILTER (WHERE stock = 0) / COUNT(*), 1)            AS pct,
  printf('%.1f%%', 100.0 * COUNT(*) FILTER (WHERE stock = 0) / COUNT(*))    AS label
FROM books;
```

5 of 60 books is 8.33%. The first column says 8 because every value involved is an integer. Writing `100.0` makes the whole calculation decimal. Multiply *before* you divide, round at the end, and use `printf()` when you want the `%` sign and a fixed number of decimals.

```exercise
c7-price-with-tax
```

> [!KEY]
> - `round(x, n)` rounds halves away from zero in SQLite, but floating-point storage means values like 2.675 can round down. Round once, at the end.
> - `ceil()` rounds up, `floor()` rounds down, `trunc()` moves toward zero. They differ for negative numbers.
> - Integer `/` drops the remainder; `%` returns it (on whole numbers). Use `100.0` or `mod()` when decimals matter.
> - `max(a, b)` / `min(a, b)` with several arguments compare within a row, and return NULL if any argument is NULL.
> - `random()` is non-deterministic: fine for sampling, wrong for reports.
