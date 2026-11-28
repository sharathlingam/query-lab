A JOIN combines tables **side by side**: each result row gets columns from both. Set operators combine query results **on top of each other**: they take two SELECTs that return the same shape and merge their rows into one result. Think of two printed lists of names. A JOIN would staple matching names together; a set operator either pours both lists into one pile, or compares them to find the names they share or the names only one of them has.

SQL has four of them:

| Operator | Returns |
|---|---|
| `UNION` | Rows from either query, duplicates removed |
| `UNION ALL` | Rows from either query, duplicates kept |
| `INTERSECT` | Rows that appear in **both** queries |
| `EXCEPT` | Rows from the first query that **don't** appear in the second |

```sql
SELECT col1, col2 FROM ...  WHERE ...
UNION | UNION ALL | INTERSECT | EXCEPT
SELECT col1, col2 FROM ...  WHERE ...
ORDER BY ...;      -- one ORDER BY, at the very end, for the combined result
```

Step through the four operators on two small lists:

```widget
set-ops
```

## UNION ALL: stack the rows

Say you need everyone in the bookstore's data who is connected to Australia, customers and authors alike, as a single list. They live in different tables with different columns, but each SELECT can shape its rows to match:

```sql run
SELECT first_name || ' ' || last_name AS name, 'customer' AS kind
FROM customers
WHERE country = 'Australia'
UNION ALL
SELECT name, 'author'
FROM authors
WHERE country = 'Australia'
ORDER BY name;
```

Five customers and one author, in one result. A few things are going on:

- Both SELECTs return **two columns**. The first query builds a full name with `||` (string concatenation) to match the authors' single `name` column.
- The literal `'customer'` / `'author'` column labels where each row came from. This is a very common trick with UNION ALL.
- The **column names come from the first SELECT** (`name`, `kind`). Aliases in later SELECTs are ignored.
- The single ORDER BY at the end sorts the **combined** result.

## UNION: stack and remove duplicates

Which countries are customers or publishers based in?

```sql run
SELECT country FROM customers
UNION
SELECT country FROM publishers
ORDER BY country;
```

Seven countries. Now change `UNION` to `UNION ALL` and run it again: 58 rows, one for each of the 50 customers and 8 publishers, with the same countries repeated over and over. `UNION` treats the combined result as a **set** and removes duplicate rows, including duplicates *within* a single query. That's why each country appears once even though 20 customers live in the USA.

So which should you use?

- **UNION ALL** when duplicates are impossible (the two queries can't return the same row, as with the `kind` label above) or when you want them (combining two batches of transactions).
- **UNION** when you want each distinct row once.

> [!PERF]
> UNION has to find the duplicates, which means sorting or hashing the entire combined result before it can return anything. On large results that's real work. If you know there can't be duplicates, write UNION ALL: it just streams the rows through. "UNION by habit" is one of the most common needless slowdowns in reporting queries.

```exercise
c5-december-active-customers
```

## The compatibility rules

Set operators compare and stack whole rows, so both queries must produce rows of the same shape:

1. **The same number of columns.** This is always enforced:

```sql run expect-error
SELECT title, price FROM books
UNION
SELECT name FROM authors;
```

2. **Columns match by position, not by name.** The first column of one query lines up with the first column of the other, whatever they're called. Swap two columns in one query by accident and you get a result that runs fine and means nothing.
3. **Compatible types.** SQLite doesn't check this (a column can hold any type), so `SELECT title FROM books UNION SELECT price FROM books` runs and mixes text and numbers in one column. PostgreSQL and SQL Server refuse to combine incompatible types.

`ORDER BY` and `LIMIT` belong to the **whole** compound query and go at the very end, after the last SELECT. You can't put an ORDER BY on the individual SELECTs inside a compound: SQLite rejects an ORDER BY before UNION. To say which column to sort by, use an alias set in the first SELECT, or a position (`ORDER BY 1`).

## INTERSECT: rows in both

Which customers ordered in 2023 **and** came back in 2024?

```sql run
SELECT customer_id FROM orders WHERE order_date <  '2024-01-01'
INTERSECT
SELECT customer_id FROM orders WHERE order_date >= '2024-01-01';
```

Thirty returning customers. Like UNION, INTERSECT removes duplicates: a customer with ten orders in each year still appears once.

## EXCEPT: rows in the first but not the second

Flip the question: who ordered in 2023 but **not** in 2024? Those are the customers the shop may have lost. This time, join `customers` in both halves so the result shows names:

```sql run
SELECT c.id AS customer_id, c.first_name, c.last_name
FROM customers c
JOIN orders o ON o.customer_id = c.id
WHERE o.order_date < '2024-01-01'
EXCEPT
SELECT c.id, c.first_name, c.last_name
FROM customers c
JOIN orders o ON o.customer_id = c.id
WHERE o.order_date >= '2024-01-01'
ORDER BY customer_id;
```

Three customers. Order matters with EXCEPT: `A EXCEPT B` is not `B EXCEPT A`. Swap the two date conditions and you get the eight customers who were new in 2024.

Notice the alias `customer_id` in the first SELECT, used by ORDER BY. Change the last line to `ORDER BY id` and SQLite answers *1st ORDER BY term does not match any column in the result set*, even though the first column is plainly an id. In a compound query SQLite matches an unqualified sort column against the first SELECT's tables, and there both `customers` and `orders` have an `id`. Aliasing the column (or writing `ORDER BY 1`) removes the doubt.

```exercise
c5-ordered-not-reviewed
```

## Set operators or joins?

Many questions can be answered either way. "Customers who ordered in 2023 but not in 2024" could also be an anti-join. Some differences to weigh:

- **Set operators compare entire rows.** Every selected column must match. A join compares only the columns in its ON condition, and the other columns can be anything.
- **Set operators treat NULLs as equal.** `SELECT NULL INTERSECT SELECT NULL` returns one row, while a join condition `a.x = b.x` never matches two NULLs. If the compared columns can be NULL, the two approaches give different answers.
- **Set operators remove duplicates** (except UNION ALL); joins don't.
- **Joins can return columns from both sides.** EXCEPT can only return what the first query selects. If you need extra details, you either repeat the joins in both halves (as above) or use an anti-join.

A useful rule of thumb: when the question is literally about comparing two *lists* ("in this list but not that one"), set operators read most naturally. When you need data from the other side, or the lists are big and you only compare by a key, a join is usually clearer.

> [!WARNING]
> SQLite evaluates chained set operators strictly **left to right**. `A UNION B INTERSECT C` means `(A UNION B) INTERSECT C`. Standard SQL (and PostgreSQL, SQL Server) give INTERSECT a higher priority, so the same text means `A UNION (B INTERSECT C)` there. If you chain different operators, think about whether the result would change, and restructure the query to make the order explicit.

> [!DIALECT]
> Oracle versions before 21c spell EXCEPT as `MINUS`. MySQL only gained INTERSECT and EXCEPT in version 8.0.31. PostgreSQL also offers `INTERSECT ALL` and `EXCEPT ALL`, which keep duplicates; SQLite doesn't have those.

> [!KEY]
> - Set operators stack the rows of two SELECTs: **UNION** (deduplicated), **UNION ALL** (everything), **INTERSECT** (in both), **EXCEPT** (in the first only).
> - Both SELECTs need the same number of columns; they match **by position**, and the names come from the first SELECT.
> - Prefer **UNION ALL** unless you need duplicates removed; deduplication costs a sort or hash.
> - One ORDER BY / LIMIT at the end applies to the whole combined result.
> - Set operators compare whole rows and treat NULLs as equal; joins compare chosen columns and never match NULL to NULL.
