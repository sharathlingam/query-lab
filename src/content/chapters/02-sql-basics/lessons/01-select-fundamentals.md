Every question you ask a relational database starts with SELECT. In Chapter 1 you ran `SELECT * FROM books` to look at a whole table. This lesson slows down and looks at what SELECT is actually doing, so that everything else in this chapter — filtering, sorting, calculating — has something solid to build on.

## Two questions: which table, which columns?

The smallest useful query answers two questions:

- **FROM** — which table do the rows come from?
- **SELECT** — which columns of those rows do you want to see?

```sql
SELECT column_1, column_2, ...
FROM table_name;
```

Picture the table as a wide spreadsheet. FROM points at the sheet; SELECT chooses which vertical slices of it to keep. Every row comes through (until you meet WHERE later in this chapter), but only the columns you name make it into the result. Choosing columns like this is called **projection**.

You *write* SELECT first, but the database reads FROM first — it has to know where the rows come from before it can pick columns out of them. Keep that in mind; it explains several rules you'll meet later in this chapter.

## All columns with `*`

The asterisk means "every column, in the order the table defines them":

```sql run
SELECT * FROM publishers;
```

Eight rows, four columns: `id`, `name`, `country`, `founded_year`. `*` is perfect for exploring a table you haven't seen before. It is a poor choice for queries you keep.

## Naming the columns you want

List the columns after SELECT, separated by commas:

```sql run
SELECT name, country
FROM publishers;
```

Same eight rows, only two columns. Why prefer this over `*` in anything you save or put in an application?

- **You get only what you need.** A price list doesn't need page counts and publisher ids. On wide tables with long text columns, the difference in data read and sent over the network is real.
- **The result's shape stays stable.** If someone adds a column to `publishers` next month, `SELECT *` silently returns an extra column. Code that reads results by position — or a spreadsheet export that expects exactly four columns — can break. A named list returns the same columns forever.
- **The query documents itself.** A reader sees exactly which data the query depends on, and so does anyone searching the codebase for every use of `country`.
- **Fewer collisions later.** When you combine tables in the Multi-Table Queries chapter, `*` brings along every column of every table — including several called `id`.

> [!TIP]
> Use `*` to explore, then replace it with a column list before the query goes anywhere permanent. Autocomplete in the editor makes typing column names quick.

## You choose the order

The result's columns appear in the order you list them, not the order in the table. Put the column your reader cares about most first:

```sql run
SELECT country, name, founded_year
FROM publishers;
```

Nothing stops you from listing the same column twice, either. It looks pointless now, but it's legal, and it becomes useful once columns can hold calculations — the original price next to a discounted one, for example:

```sql run
SELECT title, price, price
FROM books
LIMIT 5;
```

The result happily has two columns with the same header. In the next lesson you'll learn to give them distinct names.

## Previewing with LIMIT

`LIMIT n` stops after `n` rows. It's the habit to build before querying a table you don't know: a production `orders` table can hold millions of rows, and you rarely need to see them all to understand its shape.

```sql run
SELECT * FROM orders LIMIT 5;
```

Without an ORDER BY, *which* five rows you get is up to the database. That's fine for a peek and wrong for "the five newest orders" — sorting and limiting each get a full lesson later in this chapter.

## The result is a table too

Look at any result above: named columns, rows of values — just like a stored table. That's not a coincidence. In SQL, the output of a query *is* a table: a temporary, unnamed one. The idea that every query takes tables in and gives a table out is what later lets you save a query as a view, use one query's result inside another, or stack two results on top of each other.

A few consequences worth knowing now:

- A result has **no guaranteed row order** unless you ask for one with ORDER BY. A table is a set of rows, not a list.
- Result column names come from what you wrote. `SELECT price` gives a column named `price`; `SELECT price * 2` gives one literally named `price * 2`.
- A result can have zero rows. That's a valid answer ("nothing matched"), not an error.

## When a name is wrong

If you misspell a column or table, the database refuses to run the query rather than guessing what you meant:

```sql run expect-error
SELECT titel, price FROM books;
```

The error names the culprit: `no such column: titel`. When you see it, open the **Schema** panel and check the exact spelling — and the table, because the column you want may live somewhere else.

> [!WARNING]
> A query can only see the table named in FROM. `SELECT first_name FROM books` fails because `first_name` lives in `customers`, even though a column with that name exists in the database.

> [!DIALECT]
> Column names that contain spaces or clash with keywords must be quoted. Standard SQL, PostgreSQL, Oracle and SQLite use double quotes (`"order date"`), MySQL uses backticks (`` `order date` ``) and SQL Server uses square brackets (`[order date]`). SQLite accepts all three for compatibility. Better still, name columns in `snake_case` so they never need quoting.

```exercise
c2-book-catalogue
```

## Two habits from day one

**Write long SELECT lists vertically.** Once there are more than two or three columns, one column per line makes it easy to add, remove or reorder them, and a missing comma stands out:

```sql
SELECT
  title,
  price,
  stock
FROM books;
```

**Read your result before trusting it.** Check the number of rows, glance down a column or two, and ask whether the values make sense. A query that runs is not the same as a query that's right.

> [!PERF]
> `SELECT *` on a table with dozens of columns makes the database read and ship every one of them. Naming only the columns you need can also let the database answer from an index alone, without touching the table — one of the tricks covered in the Performance & Integrity chapter.

> [!KEY]
> - `SELECT` picks columns, `FROM` picks the table; the database processes FROM first.
> - `SELECT *` returns every column — great for exploring, risky in saved queries and application code.
> - Name your columns: you control which appear and in what order, and the query documents itself.
> - `LIMIT n` previews a table cheaply; without ORDER BY, which rows you get is arbitrary.
> - A query's result is itself a table, with no guaranteed row order.
