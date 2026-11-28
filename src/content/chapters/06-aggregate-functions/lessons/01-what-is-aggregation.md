Every query so far has returned rows that came straight from a table: filtered, sorted, maybe with a calculated column, but still one output row per input row. Many real questions don't want rows at all. They want a **summary**:

- How many customers do we have?
- What did we sell last month?
- What's the average price of a programming book?

Answering these means reading many rows and boiling them down to a single number. That is **aggregation**. Think of the total at the bottom of a till receipt: the receipt lists every item, but the number you care about is computed *from* all of them.

## Scalar functions vs aggregate functions

SQL has two kinds of function, and the difference matters for everything in this chapter.

| | Scalar function | Aggregate function |
|---|---|---|
| Input | One value from one row | A column of values from many rows |
| Output | One value **per row** | One value **per group of rows** |
| Examples | `round(price)`, `upper(title)`, `length(title)` | `count(*)`, `sum(stock)`, `avg(price)`, `min(...)`, `max(...)` |

A scalar function works like a calculator applied to each row separately. Run this and notice there are still five rows out, one per book:

```sql run
SELECT title, price, round(price) AS rounded
FROM books
LIMIT 5;
```

An aggregate function swallows all the rows it's given and hands back one answer. This query reads all 60 books and returns a single row:

```sql run
SELECT count(*)              AS books,
       min(price)            AS cheapest,
       max(price)            AS priciest,
       round(avg(price), 2)  AS avg_price
FROM books;
```

Here `round()` (scalar) is wrapped around `avg()` (aggregate): first the average is computed across all rows, then that one number is rounded. Scalar functions can freely be applied to the result of an aggregate.

The five aggregates you'll use every day:

| Function | Returns |
|---|---|
| `count(*)` | How many rows there are |
| `sum(x)` | The total of `x` |
| `avg(x)` | The average (mean) of `x` |
| `min(x)` | The smallest `x` |
| `max(x)` | The largest `x` |

The next lesson covers each one properly, including how they treat NULLs — the source of most aggregation bugs.

## Filter first, then summarise

WHERE runs **before** the aggregate. It decides which rows survive, and only the survivors are summarised. To ask "how many Databases books are there, and how many copies do we hold?", filter to category 13 and aggregate what's left:

```sql run
SELECT count(*)   AS books,
       sum(stock) AS copies_in_stock
FROM books
WHERE category_id = 13;
```

Change `13` to `14` (Data Science) and run it again. Same query shape, different slice of the table.

```exercise
c6-catalogue-size
```

## An aggregate query always returns one row

Without GROUP BY (coming in a moment), a query that uses an aggregate returns **exactly one row**, even if no rows matched the WHERE clause. Nothing in the catalogue costs more than 100:

```sql run
SELECT count(*)   AS books,
       max(price) AS priciest
FROM books
WHERE price > 100;
```

You still get a row: the count of nothing is `0`, and the maximum of nothing is unknown, so it's `NULL`. This is handy (a report never comes back blank), but it also means a NULL in an aggregate result might mean "there were no rows", not "the data was missing". Keep both readings in mind.

## From one summary to many: a first look at GROUP BY

One number for the whole table is useful, but the more common question is "one number **per** something": books per category, revenue per month, orders per customer. GROUP BY splits the rows into buckets that share a value, and the aggregate runs once per bucket. Step through it here:

```widget
group-by
```

In SQL that looks like this:

```sql run
SELECT category_id, count(*) AS books
FROM books
GROUP BY category_id;
```

Each `category_id` value becomes one output row, and `count(*)` counts the rows in that bucket only. The Grouping Data lesson goes deep on this; for now, the mental model is enough: **group, then aggregate each group**.

## Where aggregation sits in a query

You write a SELECT top to bottom, but the database evaluates its clauses in a different, **logical** order:

1. **FROM / JOIN** — gather the rows
2. **WHERE** — drop rows that don't match
3. **GROUP BY** — sort the survivors into groups
4. **Aggregates are computed** — one value per group
5. **HAVING** — drop groups that don't match (lesson 4)
6. **SELECT** — pick and compute the output columns
7. **ORDER BY** — sort the output
8. **LIMIT** — keep the first *n* rows

Walk through it with real intermediate rows:

```widget
execution-order
```

That order explains several rules you'd otherwise have to memorise:

- **WHERE can't use an aggregate.** When WHERE runs, the averages and counts don't exist yet — rows are still being filtered one at a time. The query below asks for books priced above the average, which sounds reasonable, but fails:

```sql run expect-error
SELECT title, price
FROM books
WHERE price > avg(price);
```

SQLite reports a *misuse of aggregate function*. (The right tool for "compare each row to an overall average" is a subquery, which you'll meet in the Subqueries and CTEs chapter.)

- **ORDER BY can sort by an aggregate,** because by the time ORDER BY runs, every group's values have been computed. `ORDER BY count(*) DESC` is perfectly fine.
- **LIMIT applies to the summary, not the raw rows.** `GROUP BY category_id ... LIMIT 3` keeps three *groups*.

> [!WARNING]
> Mixing a plain column with an aggregate — `SELECT title, count(*) FROM books;` — doesn't make sense: there are 60 titles but only one count. PostgreSQL, SQL Server and MySQL (by default) reject it. SQLite runs it anyway and shows one arbitrary title next to the count, which looks like an answer but isn't. The Grouping Data lesson explains the rule that prevents this.

```exercise
c6-programming-prices
```

## Why let the database do the maths?

You could fetch every row into a spreadsheet or a program and add them up there. For 60 books that's fine; for 60 million order lines it isn't. When the database aggregates, only the summary travels back to you — one row instead of millions — and the engine can use indexes and avoid reading columns it doesn't need. Aggregating close to the data is one of the biggest practical wins of SQL.

> [!KEY]
> - **Aggregation** turns many rows into one summary value: `count`, `sum`, `avg`, `min`, `max`.
> - **Scalar** functions return one value per row; **aggregate** functions return one value per group of rows.
> - WHERE filters rows **before** aggregation, so it can't use aggregates itself.
> - Without GROUP BY, an aggregate query returns exactly **one row** — even when no rows matched.
> - GROUP BY splits rows into buckets and runs the aggregate once per bucket.
