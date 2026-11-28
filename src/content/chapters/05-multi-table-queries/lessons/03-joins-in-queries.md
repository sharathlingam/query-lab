The bookstore keeps each fact in one place: titles in `books`, names in `authors`, dates in `orders`. Almost every useful question crosses those boundaries. "Who wrote this book?" "What did this customer buy?" A **JOIN** answers them by combining rows from two tables into one result row, wherever a condition you specify says they belong together.

A good mental model: for **each row** of the left table, the database looks through the right table for rows that satisfy the join condition. Every match produces one combined row with the columns of both. What happens to a left row with *no* match depends on the kind of join, and that difference is most of this lesson.

```sql
SELECT columns
FROM left_table  l
JOIN right_table r ON r.some_key = l.some_key     -- INNER JOIN
LEFT JOIN other  o ON o.key = l.key               -- keep l rows without a match
WHERE ...
ORDER BY ...;
```

## INNER JOIN: only the matches

Put each book next to its author's name. `books.author_id` points at `authors.id`, so that's the condition:

```sql run
SELECT b.title, a.name AS author
FROM books b
JOIN authors a ON a.id = b.author_id
ORDER BY b.title
LIMIT 10;
```

Things to notice:

- `JOIN` on its own means `INNER JOIN`. Both spellings are fine.
- `books b` gives the table a short **alias**. Once you've aliased a table, refer to it by the alias everywhere in the query.
- `ON a.id = b.author_id` is the **join condition**. It's usually "foreign key equals primary key", but it can be any true/false expression.
- `b.title` and `a.name` are **qualified** with their alias, so it's always clear which table a column comes from.

Qualifying isn't just style. Both tables have a column called `id`, and an unqualified `id` is ambiguous:

```sql run expect-error
SELECT id, title, name
FROM books
JOIN authors ON authors.id = books.author_id;
```

SQLite stops with *ambiguous column name: id*. Write `books.id` (or `b.id` with an alias) and it runs. A good habit is to qualify every column in any query that touches more than one table, even the unambiguous ones. Six months later you'll know where each column came from.

An INNER JOIN keeps only rows that found a partner. Authors 24 and 25 have no books, so they don't appear anywhere in the result above. Use the visualiser to watch rows pair up, then switch the join type to compare:

```widget
join-visualizer
{"type": "inner"}
```

## Joining three, four, five tables

Each additional JOIN brings in one more table, connected by its own ON condition. To list what was in order 160, with each book's author, walk the relationships: order → order lines → books → authors.

```sql run
SELECT o.id AS order_id, o.order_date, b.title, a.name AS author, oi.quantity
FROM orders o
JOIN order_items oi ON oi.order_id = o.id
JOIN books b        ON b.id = oi.book_id
JOIN authors a      ON a.id = b.author_id
WHERE o.id = 160
ORDER BY b.title;
```

Read the FROM clause as a path. Every ON connects the new table to one that's already in the query. If you get lost, sketch the chain of foreign keys first (the ER diagram from the previous lesson helps) and then write one JOIN per arrow.

The result has one row per **order line**, because `order_items` is the most detailed table in the chain. The order's id and date repeat on each line. That's normal and correct: they describe the order that each line belongs to.

```exercise
c5-order-contents
```

## LEFT JOIN: keep every row on the left

Sometimes a missing partner is still worth showing. Three books are self-published and have a NULL `publisher_id`. An inner join drops them, because NULL never equals anything. A **LEFT JOIN** (in full, `LEFT OUTER JOIN`) keeps every row from the left table; when there's no match, the right table's columns are filled with NULL:

```sql run
SELECT b.title, p.name AS publisher
FROM books b
LEFT JOIN publishers p ON p.id = b.publisher_id
ORDER BY p.name, b.title;
```

All 60 books are there. The first three have `NULL` as publisher: SQLite sorts NULLs first. Change `LEFT JOIN` to `JOIN` and run it again: 57 rows. Nothing warns you that three disappeared, which is why choosing between INNER and LEFT is a decision about the question, not about syntax. Ask yourself: "Should a row with no match still be in my answer?"

> [!NOTE]
> "Left" simply means the table written *before* the `LEFT JOIN` keyword: the one already in the query. In a chain of joins, a LEFT JOIN keeps every row built so far.

### The WHERE-clause trap

Here's the most common LEFT JOIN bug. The question: "List every Databases book with its 5-star reviews, if it has any." The natural first attempt filters the reviews in WHERE:

```sql run
SELECT b.title, r.id AS review_id, r.rating
FROM books b
LEFT JOIN reviews r ON r.book_id = b.id
WHERE b.category_id = 13
  AND r.rating = 5
ORDER BY b.title;
```

Three rows, and three Databases books are missing. The cause is the logical order of evaluation: the join happens first, producing NULL-padded rows for books with no reviews (or only lower ratings); **then** WHERE runs. For a padded row `r.rating` is NULL, `NULL = 5` isn't true, and the row is thrown away. The LEFT JOIN has quietly turned into an INNER JOIN.

Move the condition on the right-hand table into ON:

```sql run
SELECT b.title, r.id AS review_id, r.rating
FROM books b
LEFT JOIN reviews r ON r.book_id = b.id AND r.rating = 5
WHERE b.category_id = 13
ORDER BY b.title;
```

Now all five Databases books appear, and those without a 5-star review show NULLs. The rule:

- Conditions that decide **which right-hand rows count as a match** go in **ON**.
- Conditions that decide **which left-hand rows you want at all** go in **WHERE**.

> [!WARNING]
> In a LEFT JOIN, any WHERE condition on the right table that can't be true for NULL (`=`, `<`, `LIKE`, `IN` ...) silently discards the unmatched rows and turns your LEFT JOIN into an INNER JOIN. With an INNER JOIN, ON and WHERE give the same result, so the habit of putting filters in WHERE only bites with outer joins.

```exercise
c5-austin-cancellations
```

## Anti-join: rows with *no* match

The NULL padding is useful in itself. If a left row found no partner, then every right-hand column in its result row is NULL, **including the right table's primary key**, which can't be NULL in a real row. So "rows with no match" is a LEFT JOIN followed by an IS NULL test on that key. This pattern is called an **anti-join**. Which authors have no books?

```sql run
SELECT a.id, a.name
FROM authors a
LEFT JOIN books b ON b.author_id = a.id
WHERE b.id IS NULL;
```

Authors 24 and 25. Test the right table's **primary key** (or any NOT NULL column), not a nullable column such as `b.pages`: a book with unknown pages would also have a NULL there and be mistaken for "no book". And it must be `IS NULL`. `= NULL` is never true, so it returns nothing.

This is the standard way to ask "which customers never ordered?", "which books never sold?", "which categories are empty?". You'll meet other ways (`NOT EXISTS`, `NOT IN`) in the Subqueries and CTEs chapter.

```exercise
c5-unsold-books
```

## RIGHT JOIN and FULL OUTER JOIN

A **RIGHT JOIN** is the mirror image: it keeps every row of the *right* table. These two queries mean the same thing:

```sql
SELECT c.name, b.title FROM books b RIGHT JOIN categories c ON c.id = b.category_id;
SELECT c.name, b.title FROM categories c LEFT JOIN books b ON b.category_id = c.id;
```

Most people only ever write LEFT JOIN and order the tables accordingly; queries read more easily when the table you're keeping comes first. RIGHT JOIN is still handy when you add a table to the end of a long query and realise *that* is the one to keep.

A **FULL OUTER JOIN** keeps unmatched rows from **both** sides. It shines when you reconcile two lists. Say the warehouse counted shelves by hand and you want to compare with the system:

```sql run db=empty
CREATE TABLE system_stock (book_id INTEGER PRIMARY KEY, qty INTEGER);
CREATE TABLE shelf_count  (book_id INTEGER PRIMARY KEY, qty INTEGER);
INSERT INTO system_stock VALUES (1, 52), (2, 59), (3, 1);
INSERT INTO shelf_count  VALUES (1, 52), (3, 2), (4, 7);

SELECT s.book_id AS in_system, s.qty AS system_qty,
       c.book_id AS on_shelf,  c.qty AS shelf_qty
FROM system_stock s
FULL OUTER JOIN shelf_count c ON c.book_id = s.book_id
ORDER BY coalesce(s.book_id, c.book_id);
```

Book 1 matches; book 3 has a different count; book 2 is in the system but wasn't found on a shelf; book 4 is on a shelf but unknown to the system. Each side gets NULLs where the other has nothing. (`coalesce(a, b)` returns the first non-NULL argument; here it sorts by whichever id exists.)

```widget
join-visualizer
{"type": "full"}
```

> [!DIALECT]
> SQLite has supported RIGHT and FULL OUTER JOIN since version 3.39 (2022). Older SQLite versions you may meet in the wild reject them. PostgreSQL, SQL Server and Oracle support both. MySQL and MariaDB support RIGHT JOIN but **not** FULL OUTER JOIN; there you combine a LEFT JOIN and a RIGHT JOIN with UNION (covered later in this chapter).

## CROSS JOIN: every combination

A **CROSS JOIN** has no condition: it pairs every left row with every right row. Three Technology sub-categories and eight publishers give 24 rows, a grid you might fill in when planning which publisher to approach for which subject:

```sql run
SELECT c.name AS category, p.name AS publisher
FROM categories c
CROSS JOIN publishers p
WHERE c.parent_id = 3
ORDER BY c.name, p.name;
```

Cross joins are useful on purpose (calendars, size × colour grids, test data) and dangerous by accident. In SQLite, a `JOIN` with its ON clause forgotten *is* a cross join. `SELECT * FROM books JOIN authors` runs happily and returns 60 × 25 = 1,500 rows of nonsense. If a result is suddenly huge, check for a missing join condition first.

> [!DIALECT]
> PostgreSQL and SQL Server reject `JOIN` without ON (a syntax error), which catches the mistake. All databases accept the old comma style, `FROM books, authors WHERE ...`, which is a cross join filtered by WHERE. It works, but forgetting the WHERE has the same 1,500-row result, so prefer explicit `JOIN ... ON`.

## USING and NATURAL JOIN

When the joining columns have the **same name** in both tables, `USING` is a shorthand. `order_items` and `reviews` both have a `book_id`:

```sql run
SELECT book_id, oi.quantity, r.rating
FROM order_items oi
JOIN reviews r USING (book_id)
WHERE oi.order_id = 214
ORDER BY book_id, r.rating;
```

`USING (book_id)` means `ON r.book_id = oi.book_id`, and it merges the two columns into one, so plain `book_id` isn't ambiguous. The bookstore names its keys `id` and `author_id`, so USING rarely fits; schemas that name primary keys `book_id` everywhere use it a lot.

**NATURAL JOIN** goes further: it joins on *every* column name the two tables share, without you listing them. That sounds convenient and is a trap:

```sql run
SELECT b.id, b.title, a.name
FROM books b
NATURAL JOIN authors a
LIMIT 5;
```

Each book has been paired with the author whose `id` equals the *book's* `id`, because `id` is the only column name the two tables share. The output looks completely plausible and is completely wrong: *The Lighthouse Ledger* was written by Grace Holloway, not Mara Okonkwo.

> [!WARNING]
> Avoid NATURAL JOIN. Its condition is invisible and changes when someone adds a column. Add a `created_at` column to two tables and every NATURAL JOIN between them silently starts requiring matching timestamps. Always spell the condition out.

## Fan-out: joins multiply rows

A join returns one row per **matching pair**. When one row on the left matches five on the right, it appears five times. That's what you want when listing order lines, but it surprises people when two unrelated "many" tables are joined to the same parent. Customer 22 has 4 orders and has written 3 reviews:

```sql run
SELECT c.first_name, o.id AS order_id, r.id AS review_id
FROM customers c
JOIN orders o  ON o.customer_id = c.id
JOIN reviews r ON r.customer_id = c.id
WHERE c.id = 22
ORDER BY o.id, r.id;
```

12 rows: every order paired with every review, because nothing links a particular order to a particular review. Each order now appears three times and each review four times. The USING example above did the same: order 214's lines became 18 rows, because each book was paired with every one of its reviews (and the one book with no reviews vanished, since that was an inner join).

Before you join, ask **"what does one row of the result represent?"** Here the honest answer is "an (order, review) pair", which is meaningless. When you sum or count over such a result in the next chapter, every number would be inflated. The fix is to keep unrelated "many" tables in separate queries, or to summarise each one before joining.

> [!PERF]
> Joins on primary keys are fast because every primary key is indexed. The other side of the condition, the foreign key column, is **not** indexed automatically in SQLite. On large tables an index on columns like `order_items.order_id` can turn a full scan per lookup into a quick search; the Foreign Key Constraint lesson shows how.

> [!KEY]
> - `JOIN ... ON` (INNER) returns only rows that found a match; `LEFT JOIN` keeps every left row and pads missing right-hand columns with NULL.
> - Alias your tables and qualify every column (`b.title`); unqualified shared names are ambiguous.
> - In a LEFT JOIN, filters on the **right** table belong in **ON**; putting them in WHERE turns it into an inner join.
> - **Anti-join:** `LEFT JOIN ... WHERE right.id IS NULL` finds rows with no match.
> - RIGHT and FULL OUTER JOIN keep unmatched rows from the right or from both sides; CROSS JOIN pairs everything with everything.
> - Prefer explicit `ON` over USING-everywhere and never use NATURAL JOIN; watch for fan-out when joining several "many" tables.
