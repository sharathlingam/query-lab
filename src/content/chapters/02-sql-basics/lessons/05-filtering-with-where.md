SELECT chooses columns. **WHERE chooses rows.** It's how you go from "every book" to "Programming books under $40 that are in stock". The database tests your condition against each row in turn and keeps only the rows where the condition is TRUE.

```sql
SELECT columns
FROM table_name
WHERE condition;
```

## Comparison operators

| Operator | Meaning |
|---|---|
| `=` | equal to |
| `<>` or `!=` | not equal to (`<>` is the standard spelling; both work almost everywhere) |
| `<`, `<=` | less than, less than or equal |
| `>`, `>=` | greater than, greater than or equal |

```sql run
SELECT title, price
FROM books
WHERE price >= 40;
```

Change `>=` to `>` and run it again. Nothing changes here because no book costs exactly 40 — but on other data, that one character decides whether boundary rows are in or out. Always think about the boundary.

Text values go in single quotes, and `=` compares text **exactly**, including case. Dates in the bookstore are text in `YYYY-MM-DD` form, which has a handy property: alphabetical order is the same as date order, so `>=` on a date means "on or after" — exactly what you'd hope.

## Combining conditions: AND, OR, NOT

- `a AND b` — keep the row only if both are true.
- `a OR b` — keep it if either is true.
- `NOT a` — reverse a condition.

UK customers who joined in 2023 or later — two conditions, both required:

```sql run
SELECT first_name, last_name, joined_at
FROM customers
WHERE country = 'UK'
  AND joined_at >= '2023-01-01';
```

Change `'UK'` to `'uk'` and you get no rows at all, because `=` is case-sensitive. Change it back, then swap AND for OR and see how much wider the net becomes.

### The AND/OR precedence trap

Suppose you want Mystery (category 5) or Science Fiction (category 6) books under $15. This looks right:

```sql run
SELECT title, category_id, price
FROM books
WHERE category_id = 5 OR category_id = 6 AND price < 15;
```

Look at the results: *The Lighthouse Ledger* at 18.99 is there. Why? **AND binds tighter than OR**, just as `*` binds tighter than `+`. The database read the condition as `category_id = 5 OR (category_id = 6 AND price < 15)` — *every* Mystery book, plus the cheap Science Fiction ones. Parentheses say what you meant:

```sql
WHERE (category_id = 5 OR category_id = 6)
  AND price < 15;
```

Add the parentheses in the playground above and run it again: 12 rows become 9.

> [!WARNING]
> The precedence order is NOT, then AND, then OR. Whenever a condition mixes AND and OR, add parentheses — even if you're sure of the precedence, the next reader may not be. This bug doesn't raise an error; it just returns extra rows that are easy to miss.

## IN: matching a list

A chain of ORs on the same column is easier to write — and read — with IN:

```sql
-- same as: country = 'UK' OR country = 'Ireland' OR country = 'Canada'
WHERE country IN ('UK', 'Ireland', 'Canada')
```

`category_id IN (5, 6)` would have avoided the precedence trap above entirely, because it's a single condition. Try it in the precedence playground: `WHERE category_id IN (5, 6) AND price < 15`. `NOT IN (...)` keeps rows that match none of the values — but it has a nasty interaction with NULL that you'll meet in the NULL lesson.

```exercise
c2-low-stock-shortlist
```

## BETWEEN: ranges, inclusive

`x BETWEEN low AND high` means `x >= low AND x <= high` — **both ends included**. It works for numbers, text and ISO dates:

```sql run
SELECT title, published_date
FROM books
WHERE published_date BETWEEN '2021-01-01' AND '2021-12-31';
```

Put the smaller value first: `price BETWEEN 20 AND 10` matches nothing, without any error.

> [!WARNING]
> BETWEEN on dates is safe only while the values are pure dates. If a column holds date-times like `'2021-12-31 18:30'`, that text is *greater* than `'2021-12-31'`, so the last day's events fall outside the range. The robust pattern is a half-open range: `order_date >= '2021-01-01' AND order_date < '2022-01-01'`.

## Pattern matching with LIKE

LIKE compares text against a pattern with two wildcards:

- `%` matches any run of characters, including none.
- `_` matches exactly one character.

Titles starting with "The ":

```sql run
SELECT title
FROM books
WHERE title LIKE 'The %';
```

`'%Data%'` would find "Data" anywhere in a title, and `'___'` (three underscores) matches values exactly three characters long — try `WHERE first_name LIKE '___'` on `customers`. `NOT LIKE` inverts the match.

In SQLite, LIKE ignores case for the 26 ASCII letters, so `'%data%'` also matches *Designing Data Models*. Letters outside ASCII are matched exactly: `'Tomás' LIKE 'TOMÁS'` is false.

```exercise
c2-data-titles
```

### GLOB: SQLite's case-sensitive cousin

GLOB works like LIKE but is case-sensitive and uses Unix-style wildcards: `*` for any run of characters, `?` for one character, and `[...]` for a set of characters.

```sql
WHERE title GLOB '[A-C]*'   -- titles starting with A, B or C
WHERE title GLOB '*SQL*'    -- finds "SQL from the Ground Up"
WHERE title GLOB '*sql*'    -- finds nothing: GLOB is case-sensitive
```

Try each of these in the LIKE playground above.

> [!DIALECT]
> LIKE's case sensitivity differs between databases. PostgreSQL and Oracle: case-sensitive (PostgreSQL adds `ILIKE` for case-insensitive matching). MySQL and SQL Server: it depends on the column's collation, and the defaults are usually case-insensitive. GLOB exists only in SQLite; other databases offer regular expressions instead (`~` in PostgreSQL, `REGEXP` in MySQL).

## Apostrophes inside text

Text values are wrapped in single quotes, so how do you search for *The Clockmaker's Alibi*? Write the apostrophe **twice**:

```sql run
SELECT id, title, price
FROM books
WHERE title = 'The Clockmaker''s Alibi';
```

With a single apostrophe — `'The Clockmaker's Alibi'` — the text ends after `Clockmaker`, and the database chokes on the leftover `s Alibi'` with a syntax error. Doubling is the standard escape in every SQL database.

> [!WARNING]
> Never build SQL by pasting user input into a string. A name like O'Brien breaks the query — and a malicious value can rewrite it (SQL injection). Applications pass values as *parameters*, which the database handles safely.

## Text versus numbers

Numbers and text compare differently. Numbers compare by value; text compares character by character, like words in a dictionary:

```sql
SELECT '9' < '10' AS compared_as_text,     -- 0 (false)
       9 < 10     AS compared_as_numbers;  -- 1 (true)
```

As text, `'9'` comes *after* `'10'` because the first characters `'9'` and `'1'` decide it. This bites when numbers are stored in text columns — imported spreadsheets, product codes, years typed as text. Keep numbers in numeric columns, write numeric values without quotes (`price > 40`, not `price > '40'`), and always quote text.

> [!NOTE]
> SQLite quietly converts `'40'` to a number when you compare it with a numeric column, so `price > '40'` happens to work here, and most databases do something similar. Don't rely on it: the conversion rules differ from one database to the next, and the quotes hide what type you actually meant.

> [!KEY]
> - WHERE keeps only rows whose condition is TRUE; comparisons are `=`, `<>`/`!=`, `<`, `<=`, `>`, `>=`.
> - Text comparisons with `=` are case-sensitive; ISO dates (`'2024-03-15'`) compare correctly as text.
> - AND binds tighter than OR — use parentheses whenever you mix them.
> - `IN (...)` matches a list; `BETWEEN low AND high` includes both ends.
> - LIKE uses `%` and `_` and ignores ASCII case in SQLite; GLOB is case-sensitive with `*` and `?`.
> - Escape an apostrophe by doubling it: `'The Clockmaker''s Alibi'`.
