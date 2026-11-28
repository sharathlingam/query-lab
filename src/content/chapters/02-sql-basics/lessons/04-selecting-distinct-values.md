"Which countries do our customers live in?" sounds like a one-column query. Try it the obvious way and you get the country of every customer — 50 rows, with `USA` twenty times. What you wanted was each country *once*. That's what DISTINCT is for.

## Removing duplicate rows

```sql
SELECT DISTINCT column_1, column_2, ...
FROM table_name;
```

DISTINCT goes straight after SELECT and removes duplicate rows from the result. Compare the two versions:

```sql run
SELECT country
FROM customers;
```

```sql run
SELECT DISTINCT country
FROM customers;
```

Fifty rows become seven. The database looked at every row the query produced and kept only one copy of each different value.

A useful way to think about it: DISTINCT runs *after* the SELECT list has been computed. First the database builds the result rows, then it throws away any row that is an exact copy of one it has already kept. So DISTINCT works on whatever you selected — columns, calculations or constants.

```exercise
c2-publisher-countries
```

## DISTINCT applies to the whole row

With more than one column, DISTINCT removes rows that are duplicates *across all the selected columns*. It keeps every unique combination:

```sql run
SELECT DISTINCT country, city
FROM customers;
```

Nineteen rows. `UK` appears several times — once with `London`, once with `Edinburgh`, once with `Manchester` — because each pairing is a different combination. If two customers live in London, UK, that pair appears once.

> [!WARNING]
> DISTINCT is not a function and does not apply to just one column. `SELECT DISTINCT(country), city` looks as if it de-duplicates `country` only, but the parentheses merely wrap the first expression — the query is exactly `SELECT DISTINCT country, city`, with the same nineteen rows. There is no way to make DISTINCT apply to some columns and not others.

If you need "one row per country, plus some other column", you're really asking a grouping question — "which city? the first? the biggest?" — and that's what GROUP BY in the Aggregate Functions chapter answers.

```exercise
c2-department-roles
```

## NULLs count as one value

Three customers have no city recorded. What does DISTINCT do with them?

```sql run
SELECT DISTINCT city
FROM customers;
```

Seventeen rows: sixteen real cities plus a single `NULL`. You'll learn in the NULL lesson that `NULL = NULL` is not true — two unknowns aren't known to be equal. DISTINCT makes a practical exception and treats all NULLs as duplicates of one another, so they collapse into one row. That's almost always what you want in a "list the different values" question, but remember that the NULL row is there: "16 cities" and "17 rows" are both correct answers to slightly different questions.

## DISTINCT and keys

Before reaching for DISTINCT, think about what makes your rows unique in the first place.

**If you select the primary key, DISTINCT can never remove anything.** Every `id` is different, so every row is already unique:

```sql run
SELECT DISTINCT id, country
FROM customers;
```

All 50 rows survive. Adding DISTINCT here doesn't change the answer — it only makes the database do extra work checking for duplicates that cannot exist.

**If you leave the key out, DISTINCT may merge things that are actually different.** The bookstore has five different customers called Ava. `SELECT DISTINCT first_name FROM customers` returns `Ava` once. That's right if the question is "which first names do we have?" and wrong if it's "list our customers". Decide what one row of your answer represents — a country, a customer, a (department, job title) pair — and select exactly the columns that identify it.

> [!TIP]
> If a query returns duplicates you didn't expect, find out *why* before adding DISTINCT. Later, when you join tables, unexpected duplicates usually mean the join is matching more rows than you intended. DISTINCT hides the symptom and leaves the bug.

To *count* different values rather than list them, you'll use `COUNT(DISTINCT country)` in the Aggregate Functions chapter.

## Order is still not guaranteed

The order of rows from DISTINCT depends on how the database removed the duplicates, which can change with the data, indexes or database version. If you want the countries alphabetically, say so — sorting gets its own lesson shortly:

```sql run
SELECT DISTINCT country, city
FROM customers
ORDER BY country, city;
```

> [!PERF]
> To find duplicates, the database has to compare every result row against the others, usually by sorting all of them or building a hash table of them. On a few thousand rows that's instant; on hundreds of millions it costs real time and memory. Use DISTINCT when the question needs it, not "just in case". An index on the selected column can let the database read values already in order and skip the extra work.

> [!DIALECT]
> PostgreSQL has a non-standard `DISTINCT ON (column)` that keeps the first row for each value of that column (according to ORDER BY) while still returning other columns. SQLite and most other databases don't support it; the portable equivalent uses window functions, covered in the Window Functions chapter. The opposite keyword, `SELECT ALL`, exists everywhere — it's the default, so nobody writes it.

> [!KEY]
> - `SELECT DISTINCT` removes duplicate rows from the result, keeping one copy of each.
> - It applies to the **whole row** — every selected column — never to a single column, parentheses or not.
> - NULLs are treated as equal to each other for DISTINCT, so they collapse into one row.
> - Selecting a primary key makes DISTINCT pointless; leaving keys out can merge rows that are really different things.
> - DISTINCT costs a sort or hash on large results, and its output order isn't guaranteed without ORDER BY.
