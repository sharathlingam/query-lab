Column headers in a result come straight from your SELECT list. That works for `title`, less well for a calculation like `price * stock`, and not at all for a report a manager will read. **Aliases** let you rename what comes out of a query. **Constants** let you add columns that aren't stored in the table at all.

## Renaming columns with AS

```sql
SELECT expression AS alias_name, ...
FROM table_name AS table_alias;
```

A column alias renames a column *in the result only*. The table is unchanged.

```sql run
SELECT title AS book_title,
       price AS list_price
FROM books
LIMIT 5;
```

Aliases matter more than they first appear:

- Applications and reports often read result columns by name, so a clear, stable name is part of the query's contract with whoever consumes it.
- Calculated columns (next lesson) get clumsy default names such as `price * stock`. An alias gives them a real one.
- When the same column appears twice, aliases tell the copies apart.

### Aliases with spaces or capitals

A plain alias follows the same rules as a column name: letters, digits and underscores. For a header like *Book Title*, wrap the alias in double quotes — the quotes SQL uses for names:

```sql run
SELECT title AS "Book Title",
       price AS "Price (USD)"
FROM books
LIMIT 5;
```

Readable headers are handy for a one-off export. For anything code will read, prefer `snake_case` aliases that never need quoting.

> [!DIALECT]
> SQLite also accepts a single-quoted alias (`AS 'Book Title'`), and so do MySQL and SQL Server, but PostgreSQL and Oracle reject it with a syntax error. Double quotes are the portable choice for aliases; single quotes are for text values.

### AS is optional — and that hides a bug

You can leave the keyword out: `SELECT title book_title FROM books` works exactly like the version with AS. Many teams write AS anyway, because omitting it makes one common typo invisible. Run this:

```sql run
SELECT title price
FROM books
LIMIT 5;
```

It was meant to be `title, price`. Without the comma, SQLite reads `price` as an alias for `title`, so you get one column, *named* `price`, full of book titles. No error, just a wrong result.

> [!WARNING]
> A missing comma between two column names doesn't raise an error — it silently turns the second name into an alias for the first. If a result has fewer columns than you expected, or a column holds the "wrong" kind of data, look for a missing comma.

## Table aliases

Tables can have aliases too. Write the alias after the table name, then use it to *qualify* column names with a dot:

```sql run
SELECT b.title, b.price
FROM books AS b
LIMIT 5;
```

With one table, `b.title` and `title` mean the same thing. Table aliases earn their keep when a query reads several tables that share column names — `books.id`, `authors.id`, `orders.id`. In the Multi-Table Queries chapter you'll write `b.id` and `a.id` all the time, and short, meaningful aliases (`b` for books, `c` for customers) keep those queries readable.

Once a table has an alias, use it. Inside that query the table is now called `b`, so writing `books.title` fails with "no such column: books.title". Try it: change `b.title` to `books.title` above and run again.

> [!DIALECT]
> Oracle doesn't accept the keyword AS before a *table* alias — you must write `FROM books b`. Every database accepts that form, which is why many style guides write table aliases without AS and column aliases with it.

## Constants in the SELECT list

A SELECT list can contain *literal values* as well as columns. A constant is simply repeated on every row:

```sql run
SELECT title, price, 'USD' AS currency, 1 AS quantity
FROM books
LIMIT 5;
```

Why would you want a column that's identical on every row? Some real uses:

- **Labelling data for whoever receives it.** An export for a partner might need a `currency` or `source` column that your table doesn't store, because in your system it's implied.
- **Tagging rows when you combine results.** When you stack two queries together (set operators, in the Multi-Table Queries chapter), a constant such as `'online' AS channel` records which query each row came from.
- **Placeholders.** `NULL AS discount` reserves a column that a later step will fill in.

Without an alias, a constant's header is the literal itself — a column called `'USD'` — which is rarely what you want. Alias your constants.

## SELECT without FROM

FROM is optional. Without it, SELECT evaluates its expressions once and returns exactly one row — SQL as a calculator:

```sql run
SELECT 2 + 2 AS four,
       'Query Lab' AS app,
       19.99 * 3 AS three_copies;
```

This is more useful than it looks: it's the quickest way to check how an expression behaves before putting it in a real query. You'll use it throughout this chapter to test things like division and NULL handling on a single value.

> [!DIALECT]
> PostgreSQL, MySQL and SQL Server also allow SELECT without FROM. Oracle (before version 23ai) requires a FROM clause and provides a one-row dummy table for the purpose: `SELECT 2 + 2 FROM dual;`.

```exercise
c2-price-labels
```

## Where an alias can be used

A column alias names an *output* column, so it only exists once SELECT has produced the row. ORDER BY is processed after SELECT, so `ORDER BY list_price` works. WHERE is processed before SELECT, so standard SQL doesn't let WHERE refer to a column alias. You'll see exactly why in the sorting lesson, which walks through the order in which the database evaluates each clause.

> [!KEY]
> - `expression AS alias` renames a result column; the table itself is untouched.
> - Use double quotes for aliases with spaces or capitals — but prefer plain `snake_case`.
> - AS is optional, which is why a missing comma silently becomes an alias.
> - Table aliases (`FROM books AS b`, then `b.title`) keep multi-table queries short and clear.
> - Constants such as `'USD' AS currency` repeat on every row; SELECT without FROM returns one row of computed values.
