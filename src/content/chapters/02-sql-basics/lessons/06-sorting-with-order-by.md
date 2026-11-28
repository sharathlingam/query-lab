A table is a *set* of rows, and sets have no order. When you run a query without ORDER BY, the database hands rows back in whatever order is cheapest for it — often the order they were inserted, which *looks* sorted until the day it isn't. If order matters to you, and in reports it almost always does, you have to ask for it.

```sql
SELECT columns
FROM table_name
WHERE condition
ORDER BY expression [ASC | DESC] [NULLS FIRST | NULLS LAST], ...;
```

ORDER BY comes after WHERE. Each sort key can be a column, an expression, an alias or a column position, with its own direction.

## Ascending and descending

ASC (ascending: smallest first, A to Z, oldest date first) is the default. DESC reverses it:

```sql run
SELECT title, price
FROM books
ORDER BY price DESC;
```

Delete `DESC` and run it again to see the cheapest books first. Numbers sort by value, ISO dates sort chronologically, and text sorts by character code — which in SQLite means uppercase letters come before lowercase ones (`'Banana'` sorts before `'apple'`). Add `COLLATE NOCASE` after a text sort key to ignore case.

## Several sort keys

List more keys, separated by commas. The second key only matters when rows tie on the first; the third only when they tie on the first two, and so on — like sorting a phone book by surname, then first name.

```sql run
SELECT title, category_id, price
FROM books
ORDER BY category_id, price DESC;
```

Books are grouped by category (ascending), and within each category the most expensive come first.

> [!WARNING]
> Each key has its **own** direction. `ORDER BY price, title DESC` sorts price *ascending* and only title descending. If you want both descending, write `DESC` after each: `ORDER BY price DESC, title DESC`.

```exercise
c2-price-ranking
```

## Sorting by expressions, aliases and positions

You can sort by a calculation, by an alias you defined in SELECT, or by a column that isn't in the SELECT list at all:

```sql run
SELECT title, price, stock,
       price * stock AS inventory_value
FROM books
ORDER BY inventory_value DESC
LIMIT 5;
```

`ORDER BY price * stock DESC` gives the same result. `SELECT title FROM books ORDER BY published_date DESC` is fine too: the sort column doesn't have to be displayed.

You can also sort by position: `ORDER BY 4 DESC` means "by the fourth column in the SELECT list". It's handy for quick exploration but fragile in saved queries — insert a column and the sort silently changes meaning. Prefer names.

## Why aliases work in ORDER BY: the logical order of a query

You write the clauses in one order — SELECT, FROM, WHERE, ORDER BY, LIMIT — but the database *logically* evaluates them in another. Step through it below. The example includes GROUP BY and HAVING, which you'll learn in the Aggregate Functions chapter; for now, focus on the other steps.

```widget
execution-order
```

For the queries in this chapter, the order is:

1. **FROM** — find the source table.
2. **WHERE** — keep rows whose condition is TRUE.
3. **SELECT** — compute the output columns and create their aliases (then DISTINCT, if present).
4. **ORDER BY** — sort the result.
5. **LIMIT** — keep the first *n* rows.

That explains the alias rule from the previous lessons. When ORDER BY runs, SELECT has already created `inventory_value`, so the name exists. When WHERE runs, SELECT hasn't happened yet, so in standard SQL an alias can't be used there. SQLite is lenient and accepts it anyway:

```sql run
SELECT title, price * stock AS inventory_value
FROM books
WHERE inventory_value > 2000;
```

> [!DIALECT]
> PostgreSQL, MySQL, SQL Server and Oracle all reject an alias in WHERE ("column inventory_value does not exist"). For portable SQL, repeat the expression: `WHERE price * stock > 2000`. Every database accepts aliases in ORDER BY.

## Where do NULLs go?

Five books have no recorded page count. SQLite treats NULL as smaller than every other value, so NULLs come **first** in ascending order and **last** in descending order. To control that explicitly, add `NULLS FIRST` or `NULLS LAST` to the key:

```sql run
SELECT title, pages
FROM books
ORDER BY pages NULLS LAST;
```

Remove `NULLS LAST` and run it again: the five unknowns jump to the top.

> [!DIALECT]
> PostgreSQL and Oracle treat NULL as *larger* than every value — last in ascending order, first in descending — and both support `NULLS FIRST`/`NULLS LAST`. MySQL and SQL Server sort NULLs like SQLite but don't accept the `NULLS FIRST/LAST` syntax; there you write `ORDER BY pages IS NULL, pages` (a 0/1 flag as the first key) to push NULLs to the end. When the position of NULLs matters, say so explicitly — the defaults differ.

```exercise
c2-shortest-reads
```

## Ties need a tie-breaker

Ten books cost 14.99. With `ORDER BY price`, which of those ten comes first? **SQL doesn't say.** The database may return tied rows in any order, and that order can change when the table grows, an index is added or the database is upgraded. Your query was never wrong, but the output isn't *deterministic*.

That causes real bugs:

- A "top 5" list where the fifth item changes between page loads.
- Pagination where a book appears on page 2 *and* page 3, while another never appears at all.
- Tests that pass on your machine and fail in CI.

The fix is a **tie-breaker**: keep adding sort keys until no two rows can tie. Ending with a unique column — usually the primary key — guarantees a total order:

```sql run
SELECT id, title, price
FROM books
ORDER BY price, title, id;
```

`title` breaks ties between same-priced books in a way readers expect; `id` is the final guarantee in case two books ever share a title. Exercises and challenges in this course always spell out the tie-breaker — get into the habit of asking "what if two rows tie?" every time you write ORDER BY.

> [!PERF]
> Sorting means the database must see every row before it can return the first one, which takes time and memory on large results. An index on the sort column lets the database read rows already in order and skip the sort; with a LIMIT, it can also stop early. You'll see this in the Performance & Integrity chapter.

> [!KEY]
> - Without ORDER BY, row order is undefined — never rely on it.
> - ASC is the default; DESC reverses. Each sort key has its own direction.
> - You can sort by columns, expressions, aliases or positions (prefer names over positions).
> - Logical order: FROM → WHERE → SELECT → ORDER BY → LIMIT. That's why aliases work in ORDER BY but, in standard SQL, not in WHERE.
> - SQLite sorts NULLs first in ascending order; use `NULLS FIRST`/`NULLS LAST` to be explicit.
> - Add tie-breakers until the order is total — end with a unique column.
