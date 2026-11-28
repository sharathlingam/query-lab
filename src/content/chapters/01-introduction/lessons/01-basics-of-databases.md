Almost every app you use — a bank, a shop, a messaging service — is a thin layer of screens on top of a **database**. Before writing any SQL, it helps to have a clear picture of what a database actually holds and why it is organised the way it is.

## What is a database?

A database is an organised collection of data that a program can store, search and change reliably. The software that manages it is a **database management system (DBMS)**: it decides how data is laid out on disk, keeps it consistent when many people write at once, recovers after crashes and answers questions about it.

You never touch the files directly. You *ask* the DBMS for what you want, and it figures out how to get it. That conversation happens in SQL.

> [!NOTE]
> People say "database" for both the data and the software. "The orders database is slow" usually means the DBMS process; "back up the database" means the data. Context makes it clear.

## Tables, rows and columns

The most widely used kind of database is the **relational database**. It stores data in **tables**. A table looks like a spreadsheet grid, but with stricter rules:

- Each **column** has a name and holds one kind of fact — `title`, `price`, `published_date`.
- Each **row** is one thing — one book, one customer, one order.
- Every row in a table has the same columns.

Here is the `books` table from the bookstore database you will use throughout this course. Press **Run** (or <kbd>⌘/Ctrl</kbd> + <kbd>Enter</kbd> inside the editor):

```sql run
SELECT * FROM books LIMIT 5;
```

You just ran your first query. `SELECT *` means "all columns", `FROM books` names the table, and `LIMIT 5` keeps the output short. Notice how each row describes one book and each column one property of it.

> [!TIP]
> Every code box in a lesson is a live editor connected to a real SQLite database running in your browser. Change things and run them again — you cannot break anything: **Reset** restores the original data and **Revert** the original code.

## Why not just use a spreadsheet?

A spreadsheet is great for one person and a few thousand rows. Databases exist because real systems need more:

| Need | Spreadsheet | Database |
|---|---|---|
| Millions of rows | Slows down or breaks | Built for it, with indexes for fast lookups |
| Many users writing at once | Conflicts, overwritten edits | Transactions keep every change consistent |
| Rules about the data | Easy to type "twelve" in a price cell | Types and constraints reject bad data |
| Linking data | Copy-paste, VLOOKUP | Relationships between tables via keys |
| Asking new questions | Manual filtering | A query language (SQL) |

## Keys: how rows are identified

If two customers are both called "Ava Patel", how does the system tell them apart? Each table has a **primary key**: a column (or set of columns) whose value is unique for every row. In the bookstore, every table uses an `id` column for this.

```sql run
SELECT id, first_name, last_name, city FROM customers LIMIT 8;
```

The `id` never repeats and never changes, even if a customer moves city or changes name. That stability makes it the right thing to point at from elsewhere.

## Relationships: linking tables together

Look at the `books` output again: there's no author *name*, only an `author_id`. That number is a **foreign key** — it points at the `id` of a row in the `authors` table.

```sql run
SELECT id, title, author_id FROM books WHERE author_id = 13;
```

```sql run
SELECT * FROM authors WHERE id = 13;
```

Three books, one author row. Why not just store the author's name on every book? Because then the name would be stored three times. If it were ever corrected, you'd have to find and fix every copy — and miss one eventually. Storing each fact **once** and linking to it is the core idea of relational design (it's called *normalisation*, and you'll study it in the Multi-Table Queries chapter). Later you will learn JOINs, which stitch these tables back together in a single query.

Here is the full bookstore schema. Lines show which column points at which table:

```widget
er-diagram
{"highlight": ["books", "authors"]}
```

```exercise
c1-peek-publishers
```

## Relational vs. other kinds of databases

Relational databases (PostgreSQL, MySQL, SQLite, SQL Server, Oracle) are the default choice for most applications. You'll also hear about:

- **Document stores** (MongoDB) — store JSON-like documents; flexible shape, weaker cross-document guarantees.
- **Key-value stores** (Redis) — extremely fast lookups by key; little querying power.
- **Column stores / warehouses** (BigQuery, Snowflake, ClickHouse) — optimised for analysing billions of rows. Most of them speak SQL too.
- **Graph databases** (Neo4j) — optimised for traversing relationships.

The SQL you learn here transfers to all relational databases and to nearly every data warehouse.

## Meet SQLite

This course runs **SQLite**, the most widely deployed database engine in the world: it ships inside every phone, every major browser and countless desktop apps. Unlike PostgreSQL or MySQL, it isn't a separate server — the whole database is a single file read by a library. That makes it perfect for learning: nothing to install, and here it runs entirely inside your browser tab.

> [!DIALECT]
> About 90% of what you'll write is identical across SQLite, PostgreSQL, MySQL and SQL Server. Where they differ — date functions, string concatenation, some types — lessons point it out in boxes like this one.

> [!KEY]
> - A **database** stores data; a **DBMS** manages it and answers your questions about it.
> - Relational databases store data in **tables** made of **rows** (things) and **columns** (properties).
> - A **primary key** uniquely identifies each row; a **foreign key** points at another table's primary key.
> - Store each fact once and link to it — that's what makes data easy to keep correct.
> - SQL is how you talk to the database; this course uses SQLite, but the skills carry over everywhere.
