Is `'42'` the same as `42`? To a person, yes. To a database, one is text and the other is a number, and they sort, compare and calculate differently. Most of the time SQLite converts between them quietly and you never notice. The rest of the time you get a query that runs without error and returns the wrong answer. This lesson shows you how to see a value's real type, how to convert it on purpose with `CAST`, and where silent conversions go wrong.

## Every value has a storage class

Each individual value in SQLite is one of five **storage classes**: `NULL`, `INTEGER`, `REAL` (a floating-point number), `TEXT` or `BLOB` (raw bytes). The `typeof()` function tells you which one you're looking at:

```sql run
SELECT
  typeof(42)             AS a,
  typeof(4.2)            AS b,
  typeof('42')           AS c,
  typeof(NULL)           AS d,
  typeof(price)          AS price_type,
  typeof(stock)          AS stock_type,
  typeof(published_date) AS date_type,
  typeof(pages)          AS pages_type
FROM books
WHERE id = 5;
```

Book 5 has no page count, so `pages` is `null` for this row even though the column is declared `INTEGER`. Dates are `text`, as you saw in the previous lesson.

Unlike most databases, SQLite treats a column's declared type as a *preference* (called **type affinity**) rather than a strict rule. A column declared `INTEGER` will convert `'42'` to the number 42 on insert if it can, but it won't reject `'forty-two'`. (A table declared `STRICT` does reject it.) That flexibility is why it pays to know how conversion works.

## Converting on purpose: CAST

```sql
CAST(expression AS INTEGER | REAL | TEXT | NUMERIC | BLOB)
```

```sql run
SELECT
  CAST('42' AS INTEGER)      AS a,   -- 42
  CAST('12.9' AS INTEGER)    AS b,   -- 12: truncated, not rounded
  CAST(-12.9 AS INTEGER)     AS c,   -- -12: toward zero
  CAST('  7  ' AS INTEGER)   AS d,   -- 7: surrounding spaces are ignored
  CAST('12abc' AS INTEGER)   AS e,   -- 12: the leading number is kept
  CAST('abc' AS INTEGER)     AS f,   -- 0: no number at all
  CAST(5 AS REAL)            AS g,   -- 5.0
  CAST(19.99 AS TEXT)        AS h,   -- '19.99'
  CAST('3.0' AS NUMERIC)     AS i,   -- 3: NUMERIC picks INTEGER when it can
  CAST('3.5' AS NUMERIC)     AS j;   -- 3.5
```

`INTEGER`, `REAL` and `TEXT` do what their names say. `NUMERIC` chooses for you: it produces an INTEGER if the value is a whole number and a REAL otherwise.

> [!WARNING]
> `CAST` to INTEGER **truncates** (`'12.9'` becomes 12) and turns anything that isn't a number into **0** instead of raising an error. A typo like `'1O'` (letter O) silently becomes 1. When you convert imported text, check the results, for example by finding rows where `CAST(x AS INTEGER)` is 0 but `x` isn't `'0'`. If you want rounding, use `round()` first: `CAST(round(12.9) AS INTEGER)` is 13.

## Implicit conversion in arithmetic

Arithmetic operators need numbers, so SQLite converts text operands for you:

```sql run
SELECT
  1 + '2'          AS a,   -- 3
  '3' * '4'        AS b,   -- 12
  '5 apples' + 1   AS c,   -- 6
  'abc' + 1        AS d,   -- 1: 'abc' counts as 0
  10 / '4'         AS e,   -- 2: integer division
  10 / '4.0'       AS f;   -- 2.5
```

Convenient, but notice `'abc' + 1`: no error, just a number you didn't mean. PostgreSQL would refuse this query outright.

## Implicit conversion in comparisons

Comparisons follow stricter rules, and this is where most surprises come from:

1. If one side is a **column** with numeric affinity (`INTEGER`, `REAL`, `NUMERIC`) and the other side is text, the text is converted to a number first. So `WHERE stock = '10'` works as you'd hope.
2. If one side is a column with **TEXT** affinity and the other is a number, the number is converted to text.
3. If **neither** side is a column (two literals, or expressions such as function results), **nothing is converted**. Then any number is considered smaller than any text.

```sql run
SELECT
  '10' = 10                                          AS text_vs_number,   -- 0: no conversion
  10 < '9'                                           AS number_vs_text,   -- 1: numbers sort before text
  '10' < '9'                                         AS text_vs_text,     -- 1: compared character by character
  (SELECT COUNT(*) FROM books WHERE stock = '10')    AS column_rule;      -- 2: rule 1 converts '10'
```

`'10' < '9'` is true because text is compared one character at a time, like words in a dictionary: `'1'` comes before `'9'`, so the comparison is over before the `0` is considered.

## The text-sorting trap

The same character-by-character rule applies to ORDER BY. Numbers stored as text sort in dictionary order, which is almost never what you want:

```sql run db=empty
CREATE TABLE shelves (label TEXT);
INSERT INTO shelves VALUES ('9'), ('10'), ('100'), ('25'), ('3');

SELECT label, CAST(label AS INTEGER) AS as_number
FROM shelves
ORDER BY label;   -- now try: ORDER BY CAST(label AS INTEGER)
```

Sorted as text you get 10, 100, 25, 3, 9. Change the ORDER BY to `CAST(label AS INTEGER)` and you get 3, 9, 10, 25, 100. The same trap affects `MAX(label)`, which returns `'9'`, and range filters such as `label >= '30'`.

```exercise
c7-numeric-sort
```

## Functions that return text

`strftime()` always returns text, so comparing its result with a number falls under rule 3: no conversion, and a text value is never equal to a number.

```sql run
SELECT COUNT(*) AS books_from_2021
FROM books
WHERE strftime('%Y', published_date) = 2021;
-- Fix it either way:
--   WHERE strftime('%Y', published_date) = '2021'
--   WHERE CAST(strftime('%Y', published_date) AS INTEGER) = 2021
```

This returns 0, even though eight books were published in 2021. Worse, `strftime('%Y', published_date) > 2020` returns **all 60** books, because every text value counts as greater than every number. Either compare text with text, or CAST the result to a number.

```exercise
c7-recent-years
```

## Forcing decimal division

Integer division strikes whenever both sides are integers, including the results of `SUM()` and `COUNT()`. `SUM(stock) / COUNT(*)` returns 23 for the bookstore; the true average is about 23.08. `CAST(SUM(stock) AS REAL) / COUNT(*)` or `SUM(stock) * 1.0 / COUNT(*)` fixes it. Both are common; CAST states the intent more clearly.

> [!DIALECT]
> - **PostgreSQL** has a shorthand: `'42'::integer` means `CAST('42' AS integer)`. It is strict: `CAST('abc' AS integer)` is an error, and `'10' = 10` with a text column fails with "operator does not exist: text = integer" instead of guessing.
> - **MySQL** casts to `SIGNED`, `UNSIGNED`, `DECIMAL(10,2)` or `CHAR` rather than `INTEGER`/`TEXT`. When you compare text with a number it converts the text to a number, so `'10' = 10` is true there.
> - **SQL Server** also has `CONVERT(INT, x)`, plus `TRY_CAST()` and `TRY_CONVERT()`, which return NULL instead of failing when a value can't be converted.

> [!KEY]
> - `typeof()` shows a value's actual storage class: `integer`, `real`, `text`, `blob` or `null`.
> - `CAST(x AS INTEGER)` truncates toward zero and turns non-numbers into 0 without an error.
> - Arithmetic converts text to numbers; comparisons only convert when one side is a column with an affinity.
> - Numbers stored as text sort as text (`'10' < '9'`). CAST them before sorting or comparing.
> - `strftime()` returns text: compare it with `'2021'`, or CAST it, never with the bare number 2021.
