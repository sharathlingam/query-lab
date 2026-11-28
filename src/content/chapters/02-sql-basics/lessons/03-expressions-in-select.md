So far every column in your results has been copied straight out of a table. But the SELECT list can also *calculate*. Think of a spreadsheet where you add a column with a formula like `=B2*C2` and fill it down: SQL does the same thing, evaluating your expression once for every row, using that row's values.

## The shape of an expression

```sql
SELECT column, expression AS alias, ...
FROM table_name;
```

An expression is anything that produces a value: a column, a constant, an operator combining them, or a function call. The arithmetic operators are the ones you'd expect:

| Operator | Meaning | Example | Result |
|---|---|---|---|
| `+` | add | `price + 2` | price plus 2 |
| `-` | subtract | `price - 2` | price minus 2 |
| `*` | multiply | `price * stock` | price times stock |
| `/` | divide | `stock / 12` | stock divided by 12 (see the trap below) |
| `%` | remainder | `stock % 12` | what's left after dividing by 12 |

## Computed columns

How much money is sitting on the shelves for each book? That's price times copies in stock:

```sql run
SELECT title, price, stock,
       price * stock AS inventory_value
FROM books
LIMIT 6;
```

The new column exists only in the result — nothing is stored. Notice values such as `987.4799999999999`. Prices are stored as floating-point numbers (`REAL`), which can't represent most decimal fractions exactly, so tiny errors creep into the last digits. You'll fix the display with ROUND in a moment.

Always alias a computed column. Without `AS inventory_value`, the header would be the raw text `price * stock`.

## Operator precedence

SQL follows the arithmetic rules you learned at school: `*`, `/` and `%` are applied before `+` and `-`, and operators of equal rank go left to right. Parentheses override everything:

```sql
SELECT 2 + 3 * 4   AS without_parens,  -- 14: multiplication first
       (2 + 3) * 4 AS with_parens;     -- 20
```

This matters in real formulas. Say a coupon takes $2 off and then a 10% discount applies to what's left. `price - 2 * 0.9` subtracts 1.80 from the price — not what you meant. The correct expression is `(price - 2) * 0.9`. When in doubt, add parentheses: they cost nothing and make the intent obvious to the next reader.

## The integer division trap

Here is the single most common arithmetic surprise in SQLite. Run it and look closely:

```sql run
SELECT 5 / 2    AS int_div,
       5 / 2.0  AS real_div,
       5 * 1.0 / 2 AS also_real,
       5 % 2    AS remainder;
```

When *both* sides of `/` are integers, SQLite performs integer division: it drops the fractional part, so `5 / 2` is `2`, not `2.5`. If either side is a real number, you get a real result.

Now a realistic version. Each shelf in the shop holds 60 copies. What percentage of a shelf does each book fill?

```sql run
SELECT title, stock,
       stock / 60 * 100     AS wrong_pct,
       stock * 100.0 / 60   AS right_pct
FROM books
LIMIT 5;
```

`stock` and `60` are both integers, so `stock / 60` is `0` for any stock under 60 — and `0 * 100` is still `0`. Multiplying by `100.0` *first* makes the calculation real from the start.

> [!WARNING]
> Integer divided by integer gives an integer. Percentages, averages and ratios computed from two integer columns silently come out as whole numbers — often `0`. Make one operand real: write `100.0` instead of `100`, or multiply by `1.0` before dividing.

Integer division isn't always a bug. Sometimes it's exactly what you want — books ship in boxes of 12, so how many full boxes, and how many loose copies? For a book with 52 copies, `stock / 12` is `4` and `stock % 12` is `4`:

```sql
SELECT title, stock,
       stock / 12 AS full_boxes,
       stock % 12 AS loose_copies
FROM books;
```

Paste it into the playground above to see every book.

> [!DIALECT]
> PostgreSQL and SQL Server also do integer division when both operands are integers. MySQL and Oracle don't: there, `5 / 2` is `2.5` (MySQL has a separate `DIV` operator for integer division). Code that moves between databases is a classic source of this bug.

```exercise
c2-shelf-share
```

## Rounding for display

`ROUND(value, digits)` rounds to the given number of decimal places. Members get 15% off — here's the member price, rounded to cents:

```sql run
SELECT title, price,
       ROUND(price * 0.85, 2) AS member_price
FROM books
LIMIT 5;
```

With no second argument, ROUND rounds to a whole number (`ROUND(2.5)` is `3`), though the result is still a real number rather than an integer. You'll meet more numeric functions in the Scalar Functions chapter.

> [!NOTE]
> ROUND tidies what you *show*, but the stored `REAL` values are still approximate. Systems that handle real money usually store amounts as integer cents, or use an exact `DECIMAL`/`NUMERIC` type in databases that have one. The bookstore keeps things simple with `REAL`.

## Joining text with `||`

The `||` operator concatenates — glues — text together. To build a customer's full name, join the first name, a space, and the last name:

```sql run
SELECT first_name || ' ' || last_name AS full_name,
       city
FROM customers
LIMIT 5;
```

Numbers are converted to text automatically when you concatenate them, so `title || ' costs $' || price` produces labels such as *Neon Tide costs $14.99*. (A price like `22.5` prints as `$22.5`; formatting numbers properly is a job for the Scalar Functions chapter.)

> [!DIALECT]
> `||` is the SQL standard and works in PostgreSQL, Oracle and SQLite. In MySQL, `||` means logical OR by default — use `CONCAT(first_name, ' ', last_name)` instead. SQL Server uses `+` for strings (and also has `CONCAT`). Don't bring the `+` habit to SQLite: there, `'Sara' + 'Brown'` tries to add two numbers and returns `0`.

```exercise
c2-full-name
```

## NULL spreads through expressions

Some cells in the bookstore are `NULL` — "no value recorded". Any arithmetic or `||` involving NULL produces NULL:

```sql run
SELECT title, pages,
       ROUND(pages / 60.0, 1) AS reading_hours
FROM books
LIMIT 6;
```

*Midnight at Wren Hall* has no recorded page count, so its reading time is NULL too. The same happens with text: `'Call ' || phone` is NULL for every customer without a phone number. That's logical — if you don't know an input, you can't know the answer — but it surprises people when a whole column of labels comes out partly empty. The NULL lesson later in this chapter shows how to substitute a fallback value.

> [!KEY]
> - The SELECT list can compute values with `+ - * / %`, `||` and functions; each expression is evaluated once per row.
> - `*` `/` `%` bind tighter than `+` `-`; use parentheses whenever the order matters or might confuse a reader.
> - In SQLite, integer `/` integer is integer division (`5 / 2` is `2`); write `100.0` or `* 1.0` to get real division.
> - Use `ROUND(x, 2)` to display money; REAL values are approximate underneath.
> - `||` joins text; any NULL in arithmetic or concatenation makes the whole result NULL.
