/** Searchable SQL cheat sheet. `example` snippets run against the bookstore database. */
export interface RefEntry {
  name: string;
  syntax: string;
  description: string;
  example?: string;
  db?: string;
  dialect?: string;
}
export interface RefSection {
  title: string;
  entries: RefEntry[];
}

export const REFERENCE: RefSection[] = [
  {
    title: 'Querying',
    entries: [
      { name: 'SELECT', syntax: 'SELECT col1, col2 FROM table;', description: 'Read columns from a table. `*` selects every column.', example: 'SELECT title, price FROM books LIMIT 5;' },
      { name: 'Clause order', syntax: 'SELECT … FROM … WHERE … GROUP BY … HAVING … ORDER BY … LIMIT …', description: 'Written order. Logical evaluation order: FROM/JOIN → WHERE → GROUP BY → HAVING → SELECT → DISTINCT → ORDER BY → LIMIT.' },
      { name: 'AS (alias)', syntax: 'SELECT expr AS alias FROM table AS t', description: 'Rename a column or table in the query. Quote aliases with spaces: AS "Unit Price".', example: 'SELECT title AS book, price * 1.2 AS price_with_tax FROM books LIMIT 5;' },
      { name: 'DISTINCT', syntax: 'SELECT DISTINCT col1, col2 FROM table', description: 'Remove duplicate rows from the result (whole-row comparison).', example: 'SELECT DISTINCT country FROM customers;' },
      { name: 'WHERE', syntax: 'WHERE condition', description: 'Keep only rows where the condition is TRUE (not FALSE, not NULL).', example: 'SELECT title, price FROM books WHERE price < 10;' },
      { name: 'AND / OR / NOT', syntax: 'WHERE a AND (b OR c) AND NOT d', description: 'Combine conditions. AND binds tighter than OR — use parentheses.', example: "SELECT title FROM books WHERE (category_id = 5 OR category_id = 6) AND price < 15;" },
      { name: 'IN', syntax: 'col IN (v1, v2, …) | col IN (SELECT …)', description: 'Match any value in a list or subquery. Beware NOT IN when the list contains NULL.', example: 'SELECT name FROM categories WHERE id IN (5, 6, 7);' },
      { name: 'BETWEEN', syntax: 'col BETWEEN low AND high', description: 'Inclusive range on both ends.', example: "SELECT id, order_date FROM orders WHERE order_date BETWEEN '2024-12-01' AND '2024-12-07';" },
      { name: 'LIKE', syntax: "col LIKE 'pat%'", description: '`%` = any run of characters, `_` = exactly one. Case-insensitive for ASCII in SQLite.', example: "SELECT title FROM books WHERE title LIKE 'the %';" },
      { name: 'GLOB', syntax: "col GLOB 'Pat*'", description: 'Unix-style wildcards (`*`, `?`, `[abc]`), case-sensitive. SQLite only.', example: "SELECT title FROM books WHERE title GLOB '*[0-9]*';" },
      { name: 'IS NULL', syntax: 'col IS NULL | col IS NOT NULL', description: '`= NULL` never matches; use IS NULL. `a IS b` is a NULL-safe equality.', example: 'SELECT first_name, last_name FROM customers WHERE email IS NULL;' },
      { name: 'ORDER BY', syntax: 'ORDER BY col1 DESC, col2 ASC NULLS LAST', description: 'Sort the result. Add a unique tie-breaker for deterministic order.', example: 'SELECT title, price FROM books ORDER BY price DESC, title LIMIT 5;' },
      { name: 'LIMIT / OFFSET', syntax: 'LIMIT n OFFSET m', description: 'Return at most n rows, skipping the first m.', example: 'SELECT id, title FROM books ORDER BY id LIMIT 5 OFFSET 10;', dialect: 'SQL Server: TOP n / OFFSET … FETCH. Standard: FETCH FIRST n ROWS ONLY.' },
      { name: 'Comments', syntax: '-- line comment\n/* block comment */', description: 'Ignored by the database. Use them to explain why.' },
    ],
  },
  {
    title: 'Joins & set operators',
    entries: [
      { name: 'INNER JOIN', syntax: 'FROM a JOIN b ON b.a_id = a.id', description: 'Rows where the ON condition matches in both tables.', example: 'SELECT b.title, a.name FROM books b JOIN authors a ON a.id = b.author_id LIMIT 5;' },
      { name: 'LEFT JOIN', syntax: 'FROM a LEFT JOIN b ON …', description: 'All rows of a; NULLs where b has no match. Anti-join: add WHERE b.id IS NULL.', example: 'SELECT a.name, b.title FROM authors a LEFT JOIN books b ON b.author_id = a.id WHERE b.id IS NULL;' },
      { name: 'RIGHT / FULL JOIN', syntax: 'FROM a RIGHT JOIN b ON … | FULL OUTER JOIN', description: 'Keep all rows of b / of both sides. SQLite 3.39+.' },
      { name: 'CROSS JOIN', syntax: 'FROM a CROSS JOIN b', description: 'Every combination of rows (|a| × |b|).' },
      { name: 'Self join', syntax: 'FROM employees e JOIN employees m ON m.id = e.manager_id', description: 'Join a table to itself using two aliases.', example: 'SELECT e.name, m.name AS manager FROM employees e LEFT JOIN employees m ON m.id = e.manager_id;' },
      { name: 'USING', syntax: 'JOIN b USING (col)', description: 'Shorthand when both tables share the join column name.' },
      { name: 'UNION / UNION ALL', syntax: 'SELECT … UNION [ALL] SELECT …', description: 'Stack results. UNION removes duplicates; UNION ALL keeps them (faster).', example: "SELECT country FROM authors UNION SELECT country FROM publishers;" },
      { name: 'INTERSECT / EXCEPT', syntax: 'SELECT … INTERSECT | EXCEPT SELECT …', description: 'Rows in both / rows in the first but not the second.', example: 'SELECT country FROM customers EXCEPT SELECT country FROM authors;', dialect: 'Oracle uses MINUS for EXCEPT.' },
    ],
  },
  {
    title: 'Aggregation',
    entries: [
      { name: 'COUNT', syntax: 'COUNT(*) | COUNT(col) | COUNT(DISTINCT col)', description: 'COUNT(*) counts rows; COUNT(col) counts non-NULL values.', example: 'SELECT COUNT(*), COUNT(phone), COUNT(DISTINCT country) FROM customers;' },
      { name: 'SUM / AVG', syntax: 'SUM(expr), AVG(expr), total(expr)', description: 'Ignore NULLs. SUM of no rows is NULL; total() returns 0.0.', example: 'SELECT SUM(quantity * unit_price) AS revenue, AVG(unit_price) FROM order_items;' },
      { name: 'MIN / MAX', syntax: 'MIN(expr), MAX(expr)', description: 'Smallest / largest value; works on numbers, text and ISO dates.', example: 'SELECT MIN(order_date), MAX(order_date) FROM orders;' },
      { name: 'group_concat', syntax: "group_concat(col, ', ' ORDER BY col)", description: 'Join values into one string. string_agg() is an alias.', example: "SELECT category_id, group_concat(title, ' | ') FROM books GROUP BY category_id LIMIT 3;" },
      { name: 'GROUP BY', syntax: 'GROUP BY col1, col2', description: 'One output row per distinct combination. Selected columns must be grouped or aggregated.', example: 'SELECT status, COUNT(*) FROM orders GROUP BY status;' },
      { name: 'HAVING', syntax: 'HAVING aggregate_condition', description: 'Filter groups (after aggregation). WHERE filters rows (before).', example: 'SELECT customer_id, COUNT(*) AS n FROM orders GROUP BY customer_id HAVING COUNT(*) >= 8;' },
      { name: 'FILTER', syntax: 'COUNT(*) FILTER (WHERE cond)', description: 'Aggregate only rows matching a condition.', example: "SELECT COUNT(*) FILTER (WHERE status = 'cancelled') AS cancelled, COUNT(*) AS total FROM orders;" },
    ],
  },
  {
    title: 'Functions',
    entries: [
      { name: 'String', syntax: 'length, upper, lower, substr(s, start, len), trim, replace(s, a, b), instr(s, sub), ||, concat, concat_ws, printf/format', description: '`||` concatenates (NULL-propagating); concat() treats NULL as empty.', example: "SELECT upper(substr(first_name, 1, 1)) || '. ' || last_name, length(last_name) FROM customers LIMIT 5;" },
      { name: 'Numeric', syntax: 'round(x, n), abs, ceil, floor, trunc, mod / %, pow, sqrt, random()', description: 'Integer ÷ integer is integer division in SQLite: 5/2 = 2. Use 5/2.0 or CAST.', example: 'SELECT 5 / 2, 5 / 2.0, round(2.675, 2), ceil(1.2), 7 % 3;' },
      { name: 'Dates', syntax: "date(t, mods…), datetime, time, strftime(fmt, t), julianday, unixepoch, timediff", description: "Dates are ISO text. Modifiers: '+7 days', '-1 month', 'start of month', 'weekday 0'.", example: "SELECT date('2024-12-15', 'start of month'), date('2024-12-15', '+1 month'), strftime('%Y-%m', '2024-12-15'), julianday('2024-12-31') - julianday('2024-12-01');" },
      { name: 'strftime formats', syntax: "%Y year · %m month · %d day · %H hour · %M min · %w weekday (0=Sun) · %W week · %j day of year", description: 'strftime returns TEXT — CAST to INTEGER for arithmetic.', example: "SELECT strftime('%w', order_date) AS weekday, COUNT(*) FROM orders GROUP BY weekday;" },
      { name: 'CAST / typeof', syntax: 'CAST(expr AS INTEGER | REAL | TEXT | NUMERIC), typeof(expr)', description: 'Convert between storage classes; typeof shows what a value is.', example: "SELECT CAST('42' AS INTEGER) + 1, typeof('42'), typeof(42), typeof(4.2), typeof(NULL);" },
      { name: 'CASE', syntax: 'CASE WHEN cond THEN a WHEN … ELSE z END', description: 'Conditional value. First matching WHEN wins; no ELSE → NULL.', example: "SELECT title, price, CASE WHEN price < 15 THEN 'budget' WHEN price < 35 THEN 'standard' ELSE 'premium' END AS tier FROM books LIMIT 8;" },
      { name: 'COALESCE / IFNULL', syntax: 'COALESCE(a, b, c) | IFNULL(a, b)', description: 'First non-NULL argument.', example: "SELECT first_name, COALESCE(email, phone, 'no contact') FROM customers LIMIT 8;" },
      { name: 'NULLIF / IIF', syntax: 'NULLIF(a, b) | IIF(cond, a, b)', description: 'NULLIF returns NULL when a = b (safe division: x / NULLIF(y, 0)). IIF is a compact CASE.', example: "SELECT 10 / NULLIF(0, 0), IIF(stock = 0, 'sold out', 'available') FROM books LIMIT 3;" },
    ],
  },
  {
    title: 'Subqueries, CTEs & windows',
    entries: [
      { name: 'Scalar subquery', syntax: 'WHERE col > (SELECT AVG(col) FROM t)', description: 'A subquery returning one value, usable anywhere a value is.', example: 'SELECT title, price FROM books WHERE price > (SELECT AVG(price) FROM books) ORDER BY price;' },
      { name: 'EXISTS', syntax: 'WHERE EXISTS (SELECT 1 FROM t WHERE t.x = outer.x)', description: 'TRUE if the (usually correlated) subquery returns any row. NOT EXISTS is NULL-safe.', example: 'SELECT name FROM authors a WHERE NOT EXISTS (SELECT 1 FROM books b WHERE b.author_id = a.id);' },
      { name: 'WITH (CTE)', syntax: 'WITH name AS (SELECT …) SELECT … FROM name', description: 'Named temporary result for this statement. Chain several, comma-separated.', example: "WITH revenue AS (SELECT book_id, SUM(quantity * unit_price) AS rev FROM order_items GROUP BY book_id)\nSELECT b.title, r.rev FROM revenue r JOIN books b ON b.id = r.book_id ORDER BY r.rev DESC LIMIT 5;" },
      { name: 'WITH RECURSIVE', syntax: 'WITH RECURSIVE r(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM r WHERE n < 10) SELECT * FROM r', description: 'Anchor query + recursive step until no new rows.', example: "WITH RECURSIVE days(d) AS (SELECT '2024-12-01' UNION ALL SELECT date(d, '+1 day') FROM days WHERE d < '2024-12-07') SELECT * FROM days;" },
      { name: 'Window function', syntax: 'fn(...) OVER (PARTITION BY … ORDER BY … frame)', description: 'Computes across related rows without collapsing them.', example: 'SELECT title, category_id, price, AVG(price) OVER (PARTITION BY category_id) AS cat_avg FROM books LIMIT 8;' },
      { name: 'Ranking', syntax: 'ROW_NUMBER() | RANK() | DENSE_RANK() | NTILE(n) OVER (ORDER BY …)', description: 'RANK leaves gaps after ties, DENSE_RANK does not, ROW_NUMBER never ties.', example: 'SELECT title, price, RANK() OVER (ORDER BY price DESC) AS r, DENSE_RANK() OVER (ORDER BY price DESC) AS dr FROM books LIMIT 10;' },
      { name: 'LAG / LEAD', syntax: 'LAG(expr, offset, default) OVER (ORDER BY …)', description: 'Value from a previous / following row.', example: "SELECT order_date, LAG(order_date) OVER (ORDER BY order_date, id) AS previous FROM orders LIMIT 6;" },
      { name: 'Frames', syntax: 'ROWS | RANGE | GROUPS BETWEEN n PRECEDING AND CURRENT ROW', description: 'Which rows of the partition each window calculation sees. Default with ORDER BY: RANGE UNBOUNDED PRECEDING.' },
    ],
  },
  {
    title: 'Changing data',
    entries: [
      { name: 'INSERT', syntax: 'INSERT INTO t (c1, c2) VALUES (v1, v2), (v3, v4);', description: 'Add rows. Always list columns.', example: "INSERT INTO authors (name, country) VALUES ('Test Author', 'Chile') RETURNING id, name;" },
      { name: 'INSERT … SELECT', syntax: 'INSERT INTO t (c1) SELECT c1 FROM other WHERE …', description: 'Insert the result of a query.' },
      { name: 'Upsert', syntax: 'INSERT … ON CONFLICT (key) DO UPDATE SET col = excluded.col', description: 'Insert, or update the existing row on a unique conflict. DO NOTHING to skip.', dialect: 'MySQL: ON DUPLICATE KEY UPDATE. SQL Server: MERGE.' },
      { name: 'UPDATE', syntax: 'UPDATE t SET c1 = expr, c2 = expr WHERE …;', description: 'Change rows. Without WHERE, changes every row!', example: 'UPDATE books SET stock = stock + 10 WHERE stock = 0 RETURNING title, stock;' },
      { name: 'DELETE', syntax: 'DELETE FROM t WHERE …;', description: 'Remove rows. Without WHERE, removes every row!', example: "DELETE FROM reviews WHERE rating = 1 RETURNING id;" },
      { name: 'Transactions', syntax: 'BEGIN; … COMMIT; | ROLLBACK; | SAVEPOINT s; ROLLBACK TO s; RELEASE s;', description: 'Group statements into one all-or-nothing unit.', example: 'BEGIN;\nDELETE FROM order_items;\nSELECT COUNT(*) FROM order_items;\nROLLBACK;\nSELECT COUNT(*) FROM order_items;' },
    ],
  },
  {
    title: 'Defining structure',
    entries: [
      { name: 'CREATE TABLE', syntax: 'CREATE TABLE [IF NOT EXISTS] t (\n  id INTEGER PRIMARY KEY,\n  name TEXT NOT NULL UNIQUE,\n  price REAL CHECK (price >= 0),\n  created_at TEXT DEFAULT CURRENT_TIMESTAMP,\n  author_id INTEGER REFERENCES authors(id) ON DELETE CASCADE\n);', description: 'Define a table, its column types and constraints.', db: 'empty', example: "CREATE TABLE tags (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE);\nINSERT INTO tags (name) VALUES ('classic'), ('bestseller');\nSELECT * FROM tags;" },
      { name: 'STRICT tables', syntax: 'CREATE TABLE t (…) STRICT;', description: 'Enforce declared types (INTEGER, REAL, TEXT, BLOB, ANY). SQLite 3.37+.' },
      { name: 'ALTER TABLE', syntax: 'ALTER TABLE t RENAME TO t2 | RENAME COLUMN a TO b | ADD COLUMN c TYPE | DROP COLUMN c', description: 'SQLite cannot change a column type or add constraints in place — rebuild the table instead.' },
      { name: 'DROP', syntax: 'DROP TABLE [IF EXISTS] t; DROP VIEW v; DROP INDEX i;', description: 'Remove an object and all its data.' },
      { name: 'CREATE VIEW', syntax: 'CREATE VIEW v AS SELECT …', description: 'A saved query you can select from like a table.' },
      { name: 'CREATE INDEX', syntax: 'CREATE [UNIQUE] INDEX i ON t (c1, c2) [WHERE …]', description: 'Speed up lookups/sorts on the leading columns. Costs write speed and space.', example: 'CREATE INDEX idx_orders_customer ON orders(customer_id);\nEXPLAIN QUERY PLAN SELECT * FROM orders WHERE customer_id = 7;' },
      { name: 'CREATE TRIGGER', syntax: 'CREATE TRIGGER name AFTER UPDATE OF col ON t\nBEGIN … NEW.col … OLD.col … END;', description: 'Run statements automatically when rows change.' },
      { name: 'Introspection', syntax: "SELECT * FROM sqlite_schema; PRAGMA table_info(t); pragma_index_list('t')", description: 'Inspect tables, columns and indexes.', example: "SELECT name, type, \"notnull\", pk FROM pragma_table_info('books');" },
      { name: 'EXPLAIN QUERY PLAN', syntax: 'EXPLAIN QUERY PLAN SELECT …', description: 'Show how SQLite will execute a query: SCAN (every row) vs SEARCH (index).', example: "EXPLAIN QUERY PLAN SELECT * FROM customers WHERE email = 'x@example.com';" },
    ],
  },
];
