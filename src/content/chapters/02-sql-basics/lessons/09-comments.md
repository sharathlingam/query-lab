A query you write today will be read again — by a colleague reviewing it, by someone debugging a report at 6 p.m., or by you in six months with no memory of why it excludes cancelled orders. SQL is compact, and the *reasons* behind a query rarely show in the code. **Comments** are notes for humans that the database ignores, and good layout is what makes a query readable at a glance.

## Two kinds of comment

```sql
-- A line comment runs from two dashes to the end of the line.

/* A block comment starts with slash-star
   and can span several lines.        */
```

Both work anywhere whitespace is allowed — at the end of a line, between clauses, even in the middle of an expression:

```sql run
-- Books we can't sell right now
SELECT title,
       price      -- list price, before any discount
FROM books
WHERE stock = 0;  /* out of stock */
```

Dashes or slashes inside a text value are just text: `'-- not a comment'` is an ordinary string.

> [!DIALECT]
> `--` and `/* */` are standard and work everywhere. MySQL requires a space or tab after the two dashes (`-- note`, not `--note`) and also accepts `#` line comments, which SQLite rejects. PostgreSQL allows block comments to nest (`/* outer /* inner */ */`); SQLite, MySQL and most others end the comment at the first `*/`.

## Commenting out code while debugging

The most common use of comments isn't documentation — it's switching lines off temporarily. When a query returns no rows and you can't see why, disable conditions one at a time until rows reappear:

```sql run
SELECT title, price, stock
FROM books
WHERE category_id = 8
  -- AND stock > 0
  -- AND price < 15
;
```

That's every Romance book. Remove the `--` from one line, run, then the other, and watch which condition removes which rows. Putting each condition on its own line, starting with AND, is what makes this so easy.

Some people start the WHERE clause with a condition that's always true, `WHERE 1 = 1`, so that *every* real condition starts with AND and any of them — including the first — can be commented out:

```sql
SELECT title, price
FROM books
WHERE 1 = 1
  AND category_id = 8
  -- AND stock > 0
  AND price < 15;
```

It's harmless (the database ignores the always-true condition), though some reviewers consider it clutter in finished code.

### The trailing comma problem

Commenting out the *last* column of a SELECT list leaves a dangling comma:

```sql run expect-error
SELECT
  title,
  price,
  -- stock
FROM books;
```

The database now reads `price, FROM` and reports a syntax error near FROM. The fix is to remove the comma after `price` as well — and this exact annoyance is behind the leading-comma style discussed below.

> [!WARNING]
> An unclosed `/*` comments out *everything* after it, and SQLite doesn't complain: `SELECT title FROM books /* WHERE price > 40` happily returns all 60 books. If a filter seems to be ignored, check that every `/*` has its `*/`.

> [!WARNING]
> Some tools and logging libraries squash a query onto a single line. A `--` comment then swallows everything after it on that line, breaking the query. In SQL that's embedded in application code, prefer `/* */` for inline comments.

```exercise
c2-finish-debugging
```

## Comment the *why*, not the *what*

Anyone who reads SQL can see *what* a query does. Comments earn their place by recording what the code can't say: business rules, assumptions and surprises.

```sql
-- Bad: repeats the code
-- select books where stock is 0
SELECT title FROM books WHERE stock = 0;

-- Good: explains the decision
-- Purchasing reorders only titles with zero stock; low-stock titles are
-- handled by the weekly report, so don't widen this to stock < 5.
SELECT title FROM books WHERE stock = 0;
```

Good candidates for a comment:

- **Business rules:** "Cancelled orders are excluded — finance counts refunds separately."
- **Data quirks:** "publisher_id is NULL for self-published titles, not missing data."
- **Non-obvious choices:** "Keyset pagination, because OFFSET was too slow past page 500."
- **Warnings:** "Run only after the nightly import finishes."

## Header comments for saved queries

A query that's saved — in a reporting tool, a migration file, a scheduled job — deserves a short header that answers what someone opening the file will want to know:

```sql
/*
  Restock shortlist
  Purpose : books with fewer than 10 copies, for the Monday purchasing call
  Owner   : purchasing team
  Notes   : excludes self-published titles (publisher_id IS NULL),
            which are reordered by hand
*/
SELECT title, stock, price
FROM books
WHERE stock < 10
  AND publisher_id IS NOT NULL
ORDER BY stock, title;
```

Keep headers short and keep them true. A comment that contradicts the code is worse than no comment, so update it whenever the query changes. Change history belongs in version control, not in a growing list of dates at the top of the file.

## A short style guide

Comments help, but layout does most of the work of making SQL readable. Teams argue about details; these conventions are widely used and are the ones this course follows:

- **Keywords in UPPERCASE, names in lowercase** `snake_case`: `SELECT first_name FROM customers`.
- **One clause per line**, starting with its keyword: SELECT, FROM, WHERE, ORDER BY, LIMIT. Your eye can jump straight to the filter or the sort.
- **Indent continuation lines** — additional columns, further AND conditions — so the clause keywords stand out at the left edge.
- **One column per line** once a SELECT list gets long.
- **Meaningful aliases:** `inventory_value`, not `x`; `c` for customers is fine, `t1` and `t2` are not.
- **Name columns explicitly** instead of `SELECT *` in saved queries.
- **Single quotes for text, double quotes only for names** that genuinely need them.
- **End each statement with a semicolon.**

### Leading or trailing commas?

The classic layout puts commas at the end of each line. The *leading-comma* style puts them at the start:

```sql
-- Trailing commas                -- Leading commas
SELECT                            SELECT
  title,                              title
  price,                            , price
  stock                             , stock
FROM books;                       FROM books;
```

Leading commas make it safe to comment out any column except the first, and they make a missing comma easy to spot because the commas line up. Trailing commas read more like ordinary writing, and most published SQL uses them. Neither is wrong; what matters is that a team picks one and uses it consistently. The **Format** button in each editor applies a consistent layout for you.

> [!KEY]
> - `--` comments to the end of the line; `/* ... */` can span lines or sit inside one. Text in quotes is never a comment.
> - Commenting out lines is the quickest way to debug a filter; one condition per line makes it easy.
> - Commenting out the last column leaves a trailing comma and a syntax error; an unclosed `/*` silently swallows the rest of the query.
> - Comment the *why* — business rules, data quirks, decisions — not the *what*.
> - Give saved queries a short header, keep comments in sync with the code, and follow one consistent layout.
