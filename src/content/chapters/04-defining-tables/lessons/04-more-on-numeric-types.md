Numbers look like the simplest data there is, yet they cause some of the most expensive bugs: invoices off by a cent, totals that don't match, averages that are mysteriously whole numbers. Nearly all of them come from four facts — how big an integer can get, how floating point stores fractions, how rounding works, and what happens when you divide two integers. This lesson makes each of them visible.

## Integers: big, exact, and 64-bit

SQLite integers are signed 64-bit numbers: anything from −9,223,372,036,854,775,808 to 9,223,372,036,854,775,807. Within that range integer arithmetic is **exact**. Go past it and SQLite quietly switches to a floating-point REAL, which is no longer exact:

```sql run db=empty
SELECT typeof(9223372036854775807)        AS largest_is,
       CAST(9223372036854775807 AS TEXT)  AS largest_value,
       typeof(9223372036854775807 + 1)    AS one_more_is;
```

Nine quintillion is enough for any count or id you will meet. The smaller sizes you see in other databases (`SMALLINT`, `INT`) exist to save space, and their limits are real there: a 32-bit `INT` id overflows after about 2.1 billion rows, a migration many companies have had to do in a hurry.

> [!NOTE]
> The playground displays numbers using JavaScript, which shows integers exactly only up to about 9 quadrillion (2^53). That is why the example casts the largest value to text. The database itself stores and computes the full 64-bit value.

## Floating point: close, but not exact

`REAL` values are stored in binary floating point, like `double` in most programming languages. Binary fractions can represent ½, ¼ and ⅛ exactly, but not most decimal fractions — 0.1 is stored as the nearest binary value, which is very slightly off. Usually you never notice. Sometimes you do:

```sql run db=empty
SELECT 0.1 + 0.2          AS sum,
       0.1 + 0.2 = 0.3    AS exactly_equal,
       1.1 + 2.2          AS another_sum,
       abs((0.1 + 0.2) - 0.3) < 1e-9  AS close_enough;
```

The sum is `0.30000000000000004`, so the equality test is false (0). This is not a SQLite bug; every language that uses IEEE floating point gives the same answer. Two lessons follow:

- **Never compare computed REALs with `=`.** Compare with a tolerance (`abs(a - b) < 1e-9`), or round both sides to the precision you care about: `round(a, 2) = round(b, 2)`.
- **Never store money as REAL.** One cent of error per row adds up across millions of rows, and an accountant will find it.

> [!WARNING]
> `WHERE price = 19.99` works in the bookstore only because each price was stored from the literal `19.99`. Once a price is *computed* — `price * 1.1`, a sum, a currency conversion — exact comparison becomes unreliable.

## Money: store integer cents

The standard fix in SQLite is to store money as an **integer number of the smallest unit** — cents, pence, paise. Integer addition and multiplication are exact, and you convert to a decimal only for display. The tricky moment is the conversion itself:

```sql run
SELECT title,
       price,
       price * 100                          AS times_100,
       CAST(price * 100 AS INTEGER)         AS naive_cents,
       CAST(ROUND(price * 100) AS INTEGER)  AS price_cents
FROM books
WHERE id IN (1, 2, 17, 37);
```

`18.99 * 100` is `1898.9999999999998`, and `CAST(... AS INTEGER)` **truncates** — it chops off the fraction — giving 1898: a cent lost. Rounding first and casting second gives the right 1899. Going the other way, divide by `100.0` (not `100`) and format with `printf('%.2f', price_cents / 100.0)` to show `18.99`.

```exercise
c4-price-in-cents
```

> [!DIALECT]
> **PostgreSQL**, **MySQL**, **SQL Server** and **Oracle** have exact decimal types: `DECIMAL(10, 2)` (also spelled `NUMERIC`) stores 19.99 exactly and does exact decimal arithmetic — the usual choice for money there. SQL Server also has `MONEY`, which many teams avoid because multiplying and dividing `MONEY` values can lose precision. In SQLite, `DECIMAL(10, 2)` is just a name with NUMERIC affinity, and values are stored as REAL — the precision and scale are ignored. Integer cents are portable everywhere.

## Rounding

`ROUND(x, n)` rounds to `n` decimal places (0 if omitted) and returns a REAL. SQLite rounds halves **away from zero** — not to the nearest even number ("banker's rounding"), which some other systems use:

```sql run db=empty
SELECT round(3.14159, 2) AS pi_2dp,
       round(2.5)        AS two_and_a_half,
       round(-2.5)       AS minus_two_and_a_half,
       round(2.675, 2)   AS looks_like_a_half,
       round(0.125, 2)   AS really_a_half;
```

`2.5` rounds to 3 and `-2.5` to −3. But `2.675` rounds *down* to 2.67, because the stored binary value is 2.67499999999999982… — it was never exactly a half. `0.125` *is* exactly representable in binary, so it rounds up to 0.13. If rounding of halves matters to you (invoices, tax), this is one more reason to work in integer cents and round once, at a well-defined point.

## Integer division and CAST

When both operands are integers, `/` performs **integer division**: the result is truncated toward zero. This is the classic source of averages and percentages that come out as whole numbers:

```sql run db=empty
SELECT 7 / 2                AS integer_division,
       7 / 2.0              AS real_division,
       CAST(7 AS REAL) / 2  AS cast_first,
       7 % 2                AS remainder,
       -7 / 2               AS toward_zero,
       CAST(3.99 AS INTEGER) AS cast_truncates;
```

To get a fractional answer, make at least one side REAL: write a literal as `2.0`, multiply by `1.0`, or `CAST(x AS REAL)`. The cast has to happen **before** the division — `CAST(7 / 2 AS REAL)` is `3.0`, because the damage is already done. `%` gives the remainder, and `CAST(... AS INTEGER)` truncates rather than rounds, as you saw with cents.

> [!DIALECT]
> **PostgreSQL** and **SQL Server** also do integer division for `7 / 2` (result 3). **MySQL** does not: `7 / 2` is `3.5000`, and integer division is the separate `DIV` operator. Code ported from MySQL to SQLite or PostgreSQL can silently start truncating.

```exercise
c4-refunds-in-cents
```

> [!KEY]
> - SQLite integers are exact 64-bit values; past the limit they turn into inexact REALs.
> - REAL is binary floating point: `0.1 + 0.2` is not exactly `0.3`. Compare with a tolerance or after rounding.
> - Store money as integer cents; convert with `CAST(ROUND(price * 100) AS INTEGER)` — `CAST` alone truncates.
> - `ROUND` rounds halves away from zero, but many "halves" like 2.675 aren't exactly halves in binary.
> - Integer ÷ integer truncates: make one operand REAL (`2.0`, `* 1.0`, `CAST(x AS REAL)`) before dividing.
