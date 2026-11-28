By now you've written the same joins many times: books with their author names, books with their category names. Real projects have dozens of these, and copy-pasting them into every query is how small mistakes spread. A **view** is a saved SELECT with a name. Once it exists you query it like a table, and the database runs the saved SELECT for you each time.

Think of a view as a **window** onto the real tables. It doesn't hold anything itself; it shows the underlying data, arranged the way the view's query arranges it.

```sql
CREATE VIEW view_name AS
SELECT ...;            -- any query: joins, filters, expressions

SELECT * FROM view_name WHERE ...;   -- use it like a table

DROP VIEW view_name;
```

## Creating and querying a view

Here's a view that does the joins everyone needs for the catalogue:

```sql run
CREATE VIEW book_details AS
SELECT b.id, b.title, a.name AS author, c.name AS category, b.price, b.stock
FROM books b
JOIN authors a    ON a.id = b.author_id
JOIN categories c ON c.id = b.category_id;

SELECT title, author, price
FROM book_details
WHERE category = 'Databases'
ORDER BY price DESC, title;
```

The second statement doesn't mention a join at all. It filters on `category`, a column that doesn't exist in any table, only in the view. Whoever writes the next catalogue query gets the joins right for free.

A view is a permanent object in the database, just like a table. Run this snippet a second time and the CREATE fails with *view book_details already exists*. Press **Reset** to start over. The view's column names come from the aliases in its SELECT (`author`, `category`), so choose them as carefully as you would for a table.

Views live in the schema next to tables. SQLite stores the view's SQL text, not its rows:

```sql run
CREATE VIEW cheap_books AS
SELECT id, title, price FROM books WHERE price < 10;

SELECT type, name, sql FROM sqlite_schema WHERE type = 'view';
```

## Views are not stored data

Because only the query is stored, a view always reflects the current contents of its tables. Change a price and the view shows it immediately:

```sql run
CREATE VIEW cheap_books AS
SELECT id, title, price FROM books WHERE price < 10;

UPDATE books SET price = 8.49 WHERE id = 9;   -- Rust Planet was 9.99

SELECT * FROM cheap_books ORDER BY price, id;
```

*Rust Planet* shows the new price. Nothing had to be refreshed or rebuilt: each time you select from `cheap_books`, SQLite runs the saved query against the tables as they are at that moment. The flip side is that a view saves you typing, not work. A view over a slow five-table join is exactly as slow as the join.

> [!PERF]
> SQLite usually **flattens** a view into the query that uses it: it merges the two queries and optimises the result as if you'd written the whole thing by hand. So a simple view costs nothing extra. Views built on other views can hide surprising amounts of work, though. When a query on a view is slow, look at what the view actually does.

## Views as a stable interface

Two reasons teams use views beyond saving keystrokes:

**Hiding columns.** A view can expose only what a reader should see. A marketing analyst might get `customer_overview` with names and cities, but not emails and phone numbers. In server databases you then grant permission on the view but not on the table. (SQLite has no permissions, but the view still documents the intent.)

**A contract that survives change.** Reports and applications that query `book_details` don't care how the tables behind it are arranged. If the team later splits `books` into two tables, they rewrite the view's SELECT so it returns the same columns, and every report keeps working. The view's columns are the contract; the tables are an implementation detail.

Views can be joined to tables and to other views like any table:

```sql run
CREATE VIEW book_details AS
SELECT b.id, b.title, a.name AS author, c.name AS category, b.price
FROM books b
JOIN authors a    ON a.id = b.author_id
JOIN categories c ON c.id = b.category_id;

SELECT o.order_date, d.title, d.author, oi.quantity
FROM orders o
JOIN order_items oi  ON oi.order_id = o.id
JOIN book_details d  ON d.id = oi.book_id
WHERE o.id = 214
ORDER BY d.title;
```

```exercise
c5-staff-directory-view
```

## You can't change data through a view (in SQLite)

Since a view holds no rows, writing to it is ambiguous. If you update `author` through `book_details`, should the database rename the author, or move the book to another author? SQLite refuses to guess:

```sql run expect-error
CREATE VIEW cheap_books AS
SELECT id, title, price FROM books WHERE price < 10;

UPDATE cheap_books SET price = 7.99 WHERE id = 9;
```

*cannot modify cheap_books because it is a view*. Update the underlying table instead. If you really need writable views, SQLite lets you define `INSTEAD OF` triggers that say exactly what an INSERT, UPDATE or DELETE on the view should do; triggers are covered in the Performance and Integrity chapter.

> [!DIALECT]
> PostgreSQL automatically allows INSERT/UPDATE/DELETE on **simple** views (one table, no grouping, no DISTINCT) and passes the change through to the table. MySQL and SQL Server go a little further and accept some changes through join views, as long as each statement modifies only one underlying table. Anything more complex needs `INSTEAD OF` triggers there too.

## Changing and dropping views

`DROP VIEW` removes the view and nothing else; the tables and their data are untouched. SQLite has no way to edit a view in place, so to change one, drop it and create it again. `IF EXISTS` and `IF NOT EXISTS` make scripts safe to run more than once:

```sql run
DROP VIEW IF EXISTS cheap_books;
CREATE VIEW cheap_books AS
SELECT id, title, author_id, price FROM books WHERE price < 12;

SELECT * FROM cheap_books ORDER BY price, id;
```

This snippet can be run as often as you like, because the first line clears away the previous version.

> [!WARNING]
> SQLite doesn't stop you from dropping a table that a view uses. The view stays in the schema until someone queries it, and then it fails with *no such table*. Before dropping or renaming a table, search `sqlite_schema` for views that mention it.

> [!DIALECT]
> PostgreSQL, MySQL and Oracle have `CREATE OR REPLACE VIEW`, and SQL Server has `CREATE OR ALTER VIEW`. SQLite rejects both; use DROP + CREATE.

```exercise
c5-catalogue-view-publisher
```

### Temporary views

`CREATE TEMP VIEW` (or `TEMPORARY`) makes a view that exists only for the current connection and disappears when it closes. It's handy for breaking a long analysis into named steps without leaving clutter in a shared database:

```sql run
CREATE TEMP VIEW big_orders AS
SELECT order_id, book_id, quantity FROM order_items WHERE quantity >= 3;

SELECT name, type FROM sqlite_temp_schema;
```

Temporary objects live in a separate `temp` schema, listed by `sqlite_temp_schema` instead of `sqlite_schema`.

## Materialized views

Sometimes you *do* want the results stored, because the query is expensive and slightly stale data is acceptable: a dashboard recalculated every hour, for example. That's a **materialized view**: the database runs the query once, stores the rows, and only recomputes them when told to.

> [!DIALECT]
> PostgreSQL: `CREATE MATERIALIZED VIEW sales_by_month AS SELECT ...;` and later `REFRESH MATERIALIZED VIEW sales_by_month;`. Oracle has materialized views with automatic refresh options, and SQL Server has *indexed views* that are kept up to date on every write. SQLite and MySQL have none; the usual substitute is a real table filled by `INSERT INTO ... SELECT` and rebuilt on a schedule.

## Virtual tables

You've already queried things that look like tables but aren't stored as tables: `pragma_table_info('books')` and `pragma_foreign_key_list('books')`. These are **table-valued functions**, one kind of SQLite **virtual table**. A virtual table looks like a table to your queries, but its rows are produced by code inside SQLite instead of being read from storage:

```sql run
SELECT name, type, "notnull", pk
FROM pragma_table_info('orders');
```

Because it behaves like a table, you can filter it, sort it, even join it to other tables. Other built-in examples:

- `json_each('["a","b"]')` turns a JSON array into rows, one per element.
- **Full-text search** modules index text for fast word searches. Query Lab's SQLite includes FTS4 (not the newer FTS5):

```sql run
CREATE VIRTUAL TABLE book_search USING fts4(title);
INSERT INTO book_search (title) SELECT title FROM books;

SELECT title FROM book_search WHERE book_search MATCH 'data';
```

`MATCH 'data'` finds titles containing the *word* "data", ignoring case: something `LIKE '%data%'` can't do efficiently on large text, since LIKE has to scan every row. Views and virtual tables have the same appeal: something that isn't an ordinary table, presented through the ordinary table interface, so all the SQL you know keeps working.

> [!KEY]
> - A **view** is a named, saved SELECT; query it like a table, including in joins.
> - Views store the query, not the rows: they always show current data and cost as much as their query.
> - Use views to share tricky joins, hide columns and give reports a stable interface while tables change.
> - In SQLite, views are read-only (unless you add `INSTEAD OF` triggers) and are changed with `DROP VIEW` + `CREATE VIEW`; `TEMP` views vanish when the connection closes.
> - **Materialized views** (PostgreSQL, Oracle) store results and must be refreshed; SQLite doesn't have them.
> - **Virtual tables** such as `pragma_table_info(...)` and FTS indexes produce rows from code but are queried like tables.
