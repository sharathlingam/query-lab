Real data has gaps. A customer didn't give a phone number. Nobody recorded how many pages a book has. A self-published book has no publisher at all. SQL marks every such gap with **NULL**, and NULL follows rules unlike any other value. Most of the "my query returned the wrong rows" bugs that beginners (and experienced developers) hit come down to forgetting those rules.

## What NULL means

NULL means *no value is stored here*. It is not zero, not an empty string `''`, and not the text `'NULL'`. Usually it means **unknown** ("we don't know this customer's city"), and sometimes **not applicable** ("this book has no publisher"). SQL uses the same NULL for both, so it's worth knowing which one each nullable column in your schema means.

The bookstore has plenty of real NULLs: 6 customers have no email, 13 no phone and 3 no city; 3 books have no publisher and 5 have an unknown page count; one author has no recorded country or birth year.

```sql run
SELECT id, first_name, last_name, email, phone, city
FROM customers
WHERE id IN (1, 4, 8, 13, 25);
```

## `= NULL` never matches

Here is the trap almost everyone falls into once. Find the customers with no email:

```sql run
SELECT first_name, last_name, email
FROM customers
WHERE email = NULL;
```

No rows — even though six customers have no email. Comparing anything with NULL, using `=`, `<>`, `<` or any other comparison, doesn't produce TRUE or FALSE. It produces NULL, meaning *unknown*: if you don't know a customer's email, you can't know whether it equals anything. And WHERE keeps a row only when its condition is TRUE. Unknown isn't TRUE, so every row is thrown away. Even `NULL = NULL` is unknown — two unknown values aren't known to be equal.

## IS NULL and IS NOT NULL

To test whether a value is missing, use the special operators `IS NULL` and `IS NOT NULL`. They always answer TRUE or FALSE:

```sql run
SELECT first_name, last_name, phone
FROM customers
WHERE email IS NULL;
```

Six rows. Two of them have no phone either, so you couldn't contact them at all. Swap in `IS NOT NULL` to get the other 44.

```exercise
c2-self-published
```

## Three-valued logic

Because comparisons can return unknown, SQL conditions have three possible outcomes: TRUE, FALSE and UNKNOWN (shown as NULL). AND, OR and NOT extend sensibly:

- `FALSE AND unknown` is FALSE — one false part is enough to make the whole thing false.
- `TRUE OR unknown` is TRUE — one true part is enough.
- `TRUE AND unknown`, `FALSE OR unknown` and `NOT unknown` stay unknown.

Pick values for `a` and `b` below and watch the results, then scan the comparisons underneath:

```widget
null-logic
```

You can check the same rules with SELECT and no FROM — paste this into any playground (SQLite shows TRUE as `1` and FALSE as `0`):

```sql
SELECT NULL = NULL AS equal,      -- NULL
       NULL <> 5   AS not_equal,  -- NULL
       NULL AND 0  AS and_false,  -- 0
       NULL OR 1   AS or_true,    -- 1
       NOT NULL    AS negated;    -- NULL
```

### The negation trap

Which customers *don't* live in London?

```sql run
SELECT first_name, last_name, city
FROM customers
WHERE city <> 'London';
```

41 rows. There are 50 customers and 6 live in London, so where are the other 3? They're the customers with no city. For them, `city <> 'London'` is unknown, so WHERE drops them. Whether that's right depends on the question. If "not in London" should include customers whose city you don't know, say so explicitly:

```sql
WHERE city <> 'London' OR city IS NULL
```

> [!WARNING]
> Any condition on a nullable column silently excludes the NULL rows — including negative ones like `<>`, `NOT LIKE` and `NOT IN`. Whenever you filter a column that allows NULL, ask: "What should happen to the rows where this is missing?"

## Null-safe comparison with IS and IS NOT

SQLite lets `IS` and `IS NOT` compare any two values, not just NULL. They treat NULL as an ordinary, comparable value: `a IS b` is TRUE when both are equal *or* both are NULL, and never unknown.

```sql
WHERE city IS NOT 'London'
```

Go back to the negation-trap playground, change `<>` to `IS NOT` and run it: 44 rows. The customers with no city are included this time, because `NULL IS NOT 'London'` is TRUE.

> [!DIALECT]
> The SQL standard spells this `a IS DISTINCT FROM b` and `a IS NOT DISTINCT FROM b`. PostgreSQL, SQL Server 2022+ and SQLite (3.39+) support it. MySQL uses the null-safe equality operator `a <=> b`. SQLite's short form `IS` / `IS NOT` with a non-NULL value works only in SQLite.

## NULL in calculations and text

As the expressions lesson showed, NULL spreads: any arithmetic or `||` with a NULL operand returns NULL. `pages / 60.0` is NULL for a book with unknown pages; `first_name || ' ' || phone` is NULL for a customer without a phone, so even the known first name is lost.

## Replacing NULL: COALESCE and IFNULL

`COALESCE(a, b, c, ...)` returns its first argument that isn't NULL. It's how you supply a fallback:

```sql run
SELECT first_name, last_name,
       COALESCE(city, 'Unknown') AS city,
       IFNULL(phone, 'no phone') AS phone
FROM customers
WHERE id IN (1, 8, 13, 25, 42);
```

COALESCE takes any number of arguments and tries them left to right, so you can chain fallbacks: `COALESCE(a, b, 'default')` means "a, or else b, or else the default". `IFNULL(x, y)` is a two-argument shorthand. Both only change what the query *shows* — the stored data is still NULL.

> [!DIALECT]
> COALESCE is standard and works everywhere — prefer it. The two-argument shortcuts differ: `IFNULL` (SQLite, MySQL), `ISNULL` (SQL Server), `NVL` (Oracle). Also note that Oracle treats an empty string `''` as NULL; every other major database, SQLite included, treats `''` as a real, known value.

> [!TIP]
> SQLite's `concat()` function treats NULL as an empty string, so `concat(first_name, ' ', phone)` keeps the name even when the phone is missing. `||` doesn't.

```exercise
c2-contact-fallback
```

## NULL in sorting and DISTINCT

Two rules you've already met, now in one place:

- **Sorting:** SQLite sorts NULLs before every other value, so they come first in ascending order and last in descending order. Write `NULLS FIRST` or `NULLS LAST` when it matters.
- **DISTINCT:** all NULLs count as one value, so they collapse into a single row.

In the Aggregate Functions chapter you'll add a third: functions such as `COUNT(column)` and `AVG(column)` skip NULLs entirely.

## A preview: NOT IN and NULL

One more trap, which becomes serious once you write subqueries. What does this return?

```sql run
SELECT title, publisher_id
FROM books
WHERE publisher_id NOT IN (1, 2, NULL);
```

Nothing at all. For a book with publisher 3, the database checks `3 <> 1 AND 3 <> 2 AND 3 <> NULL`. The last part is unknown, and `TRUE AND TRUE AND unknown` is unknown, so the row is dropped — and the same happens to every row. A single NULL inside a NOT IN list empties the result. Nobody types `NULL` into a list on purpose, but when the list comes from a subquery over a nullable column, it sneaks in. You'll learn the safe alternatives in the Subqueries and CTEs chapter.

> [!KEY]
> - NULL means "no value" (unknown or not applicable) — not 0, not `''`.
> - Comparisons with NULL are unknown, and WHERE keeps only TRUE rows, so `= NULL` never matches. Use `IS NULL` / `IS NOT NULL`.
> - Three-valued logic: `FALSE AND unknown` is FALSE, `TRUE OR unknown` is TRUE, everything else involving unknown stays unknown.
> - Filters such as `city <> 'London'` silently drop NULL rows; add `OR city IS NULL` or use the null-safe `IS NOT`.
> - NULL spreads through arithmetic and `||`; `COALESCE(a, b, 'default')` supplies fallbacks.
> - A NULL inside `NOT IN (...)` makes the condition never TRUE.
