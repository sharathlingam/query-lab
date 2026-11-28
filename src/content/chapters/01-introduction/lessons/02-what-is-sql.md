**SQL** (Structured Query Language — pronounced "S-Q-L" or "sequel", both are fine) is the language you use to talk to relational databases. It is over fifty years old and still one of the most valuable skills in software and data work, because nearly every system that stores important data speaks it.

## You describe *what*, not *how*

Most programming languages are **imperative**: you spell out each step. To find expensive books in Python, you might write a loop:

```text
result = []
for book in books:
    if book.price > 40:
        result.append(book.title)
```

SQL is **declarative**: you describe the result you want and let the database work out the steps.

```sql run
SELECT title
FROM books
WHERE price > 40;
```

You didn't say *how* to find those rows — whether to scan the whole table, use an index, or split the work across CPU cores. The database's **query planner** decides. That's why the same SQL can run fast on 60 rows or 60 million: the database picks a strategy based on the data and the indexes available.

> [!TIP]
> Thinking declaratively takes practice. When a query feels hard, stop thinking about loops and ask: "What does one row of my answer look like, and which rows belong in it?"

## A tiny bit of history

- **1970** — Edgar F. Codd, a researcher at IBM, publishes the *relational model*: data as tables, queried with set-based mathematics.
- **1974** — IBM researchers design SEQUEL, a readable English-like language for that model. It's later renamed SQL.
- **1979 onward** — commercial databases (Oracle, then IBM DB2, and many others) ship SQL.
- **1986** — SQL becomes an ANSI/ISO standard. The standard keeps growing (window functions in 2003, JSON in 2016...).

Every vendor implements the standard *plus* extras, so each database has its own **dialect**. The core — SELECT, WHERE, JOIN, GROUP BY, INSERT, UPDATE — is the same everywhere.

## Anatomy of a SQL statement

A statement is built from **clauses**, each starting with a keyword. Click through the parts below:

```widget
query-anatomy
```

A few rules about how SQL is written:

**Keywords are case-insensitive.** These are identical:

```sql run
select title, price from books where price < 9;
```

```sql run
SELECT title, price FROM books WHERE price < 9;
```

The convention — used in this course — is UPPERCASE keywords and lowercase table and column names. It makes queries easier to scan.

**Whitespace doesn't matter.** You can put a whole query on one line or spread it out. For anything longer than one line, put each clause on its own line:

```sql run
SELECT
  title,
  price,
  stock
FROM books
WHERE stock = 0;
```

**Statements end with a semicolon.** A single statement runs fine without one, but when you run several at once, the semicolons separate them:

```sql run
SELECT COUNT(*) FROM books;
SELECT COUNT(*) FROM authors;
```

Only the *last* result is shown as a table; earlier statements are summarised above it.

**Text values go in single quotes; names don't.**

```sql run
SELECT title, price FROM books WHERE title = 'Neon Tide';
```

> [!WARNING]
> Use single quotes `'...'` for text. In standard SQL, double quotes `"..."` are for *names* (like a column called `"order"`). SQLite will sometimes accept `"Neon Tide"` as text for backward compatibility, but other databases will fail with "column does not exist" — build the right habit now.

```exercise
c1-two-columns
```

## SQL is more than queries

Although "query" is in the name, SQL does far more than read data. With it you also create tables, insert and change rows, control who can access what, and group changes into all-or-nothing transactions. The next lesson sorts these into families.

> [!DIALECT]
> Database products layered their own languages on top of SQL for writing procedures: **PL/pgSQL** (PostgreSQL), **T-SQL** (SQL Server), **PL/SQL** (Oracle). They add variables, loops and IF statements. Plain SQL — what this course teaches — works across all of them.

> [!KEY]
> - SQL is the standard language for relational databases.
> - It's **declarative**: you describe the result, the database's planner chooses how to compute it.
> - Statements are made of clauses (`SELECT`, `FROM`, `WHERE`, ...). Keywords are case-insensitive and whitespace is free.
> - Text values use **single quotes**; double quotes are for identifiers.
> - Every database speaks a dialect of the same standard core.
