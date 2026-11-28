"Show me the five best-stocked books." "Load the next page of search results." Many real questions want only *part* of a result. LIMIT caps how many rows come back, and OFFSET skips rows before it starts counting. Together with ORDER BY they give you top-N lists and pagination.

```sql
SELECT columns
FROM table_name
WHERE condition
ORDER BY sort_keys
LIMIT row_count OFFSET rows_to_skip;
```

LIMIT is the very last step of the query: the database filters, computes, sorts, and only *then* keeps the first `row_count` rows.

## Top-N queries

The five most expensive books:

```sql run
SELECT title, price
FROM books
ORDER BY price DESC, title
LIMIT 5;
```

Read it in logical order: sort every book by price (highest first, ties alphabetically), then keep the first five rows. Change `5` to `3`. Notice that three books cost 49.99, but only one makes the cut — `title` decides which. Without that tie-breaker, the database would pick one of the three arbitrarily.

> [!WARNING]
> LIMIT without ORDER BY returns *some* rows, not the *first* or *best* rows. `SELECT title FROM books LIMIT 5` is fine for a quick peek at a table; it is not "the five newest books", even if it looks like it today. Any time the question contains "top", "first", "latest" or "cheapest", the query needs an ORDER BY — with a tie-breaker.

```exercise
c2-top-stock
```

## Skipping rows with OFFSET

OFFSET tells the database to throw away that many rows (after sorting) before LIMIT starts counting. Rows 11–15 of the catalogue in title order:

```sql run
SELECT id, title
FROM books
ORDER BY title, id
LIMIT 5 OFFSET 10;
```

### Pagination arithmetic

A website listing books 5 per page uses `LIMIT 5`, and the offset grows with the page number:

| Page | Rows shown | OFFSET |
|---|---|---|
| 1 | 1–5 | 0 |
| 2 | 6–10 | 5 |
| 3 | 11–15 | 10 |
| *p* | … | (*p* − 1) × 5 |

The general rule: for page *p* with *s* rows per page, use `LIMIT s OFFSET (p - 1) * s`. The classic off-by-one bug is `OFFSET p * s`, which skips page 1 entirely.

How many pages are there? With 60 books and 8 per page, 60 ÷ 8 = 7.5, so there are 8 pages and the last one shows only 4 books. Asking for a page beyond the end isn't an error — it just returns no rows. Try `OFFSET 100` above.

Pagination only works if the sort order is **total**. If ties are allowed to shuffle between queries, a book can appear on two pages and another on none. That's why the example sorts by `title, id`, not just `title`.

> [!NOTE]
> SQLite also accepts the MySQL-style `LIMIT 10, 5`, which means *skip 10, return 5* — the offset comes first, the opposite of what the words suggest. Prefer the explicit `LIMIT 5 OFFSET 10`. To skip rows without capping the total, SQLite lets you write `LIMIT -1 OFFSET 10`.

```exercise
c2-catalogue-page
```

## The hidden cost of deep OFFSETs

OFFSET doesn't magically jump to row 10,000. To return page 1,000 of a 10-per-page list, the database must produce and sort the first 9,990 rows, then discard them. Page 1 is fast; page 1,000 is a thousand times more work. A second problem: if rows are added or deleted while someone is paging, everything shifts — a reader can see the same item twice or miss one.

**Keyset pagination** (also called the *seek method*) avoids both. Instead of saying "skip 40 rows", remember the sort key of the last row the user saw and ask for the rows after it:

```sql run
SELECT id, title, price
FROM books
WHERE id > 40          -- the last id shown on the previous page
ORDER BY id
LIMIT 5;
```

With an index on `id` (every primary key has one), the database jumps straight to `id` 41 and reads five rows, no matter how deep into the list you are. If you sort by a non-unique column, carry the tie-breaker along too. The last book on the previous page was *Orbit of Glass* (price 14.99, id 7), so the next page starts after that pair:

```sql run
SELECT id, title, price
FROM books
WHERE price > 14.99 OR (price = 14.99 AND id > 7)
ORDER BY price, id
LIMIT 5;
```

SQLite, PostgreSQL and MySQL also accept the shorter *row value* form, `WHERE (price, id) > (14.99, 7)`.

The trade-off: keyset pagination can't jump straight to "page 37"; it only moves forward (or backward) from a known row. That suits infinite scroll, "Next" buttons and batch jobs that walk through a whole table — which is most real pagination.

> [!PERF]
> Large OFFSETs scale linearly: the database still reads every skipped row. For deep pages or big exports, use keyset pagination on an indexed, unique sort key (`WHERE id > :last_id ORDER BY id LIMIT n`). Its speed stays constant however far in you go.

## Other databases, other syntax

LIMIT isn't part of the SQL standard, although several databases support it.

> [!DIALECT]
> - **MySQL, PostgreSQL, SQLite:** `LIMIT 5 OFFSET 10`.
> - **SQL Server:** `SELECT TOP 5 title FROM books ORDER BY price DESC`; for paging, `ORDER BY price DESC OFFSET 10 ROWS FETCH NEXT 5 ROWS ONLY` (ORDER BY is required).
> - **Standard SQL, PostgreSQL, Oracle 12c+, Db2:** `ORDER BY price DESC OFFSET 10 ROWS FETCH FIRST 5 ROWS ONLY`. SQLite doesn't support `FETCH FIRST` — it's a syntax error here.
> - **Ties at the cutoff:** SQL Server's `TOP 5 WITH TIES` and the standard `FETCH FIRST 5 ROWS WITH TIES` (PostgreSQL 13+, Oracle) also return any rows tied with the last one. SQLite has no equivalent; window functions, covered later in the course, solve it portably.

> [!KEY]
> - `LIMIT n` keeps the first *n* rows of the final, sorted result; it is evaluated last.
> - Top-N questions need ORDER BY **and** a tie-breaker; LIMIT alone returns arbitrary rows.
> - Page *p* of size *s*: `LIMIT s OFFSET (p - 1) * s`. Pagination needs a total order.
> - Deep OFFSETs read and discard every skipped row; keyset pagination (`WHERE id > last_seen ORDER BY id LIMIT n`) stays fast.
> - SQL Server uses `TOP`; the standard form is `FETCH FIRST n ROWS ONLY`.
