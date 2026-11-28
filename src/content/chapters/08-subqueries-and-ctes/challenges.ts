import type { Exercise } from '../../types';

export const challenges: Exercise[] = [
  {
    id: 'c8-books-above-average',
    title: 'Books Above Average',
    prompt: `The pricing team wants to see the premium end of the catalogue: every book priced **above the average price of all books**.

Return \`title\`, \`price\` and \`above_avg\` — how far the price is above that average, rounded to 2 decimals. Sort by \`price\` (highest first), then \`title\`.`,
    dataset: 'bookstore',
    solution: `SELECT
  title,
  price,
  round(price - (SELECT AVG(price) FROM books), 2) AS above_avg
FROM books
WHERE price > (SELECT AVG(price) FROM books)
ORDER BY price DESC, title;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'The average of all books is a single value. A scalar subquery can supply it wherever you need it.',
      'Use `(SELECT AVG(price) FROM books)` twice: once in WHERE to filter, once in SELECT to compute the difference.',
      'SELECT title, price, round(price - (SELECT ___ FROM books), 2) AS above_avg FROM books WHERE price > (___) ORDER BY price DESC, title;',
    ],
    explanation: `The scalar subquery is computed independently of the outer rows (it isn't correlated), so the database can evaluate it once and reuse the value. The average is about 25.57, and 23 books are above it.

\`WHERE price > AVG(price)\` fails because WHERE looks at one row at a time. Adding \`GROUP BY id HAVING price > AVG(price)\` "runs" but compares each book with the average of its own one-row group, which is just its own price, so nothing passes.`,
    difficulty: 'easy',
    wrongAnswers: [
      'SELECT title, price, round(price - AVG(price), 2) AS above_avg FROM books WHERE price > AVG(price) ORDER BY price DESC, title;',
      'SELECT title, price, price - (SELECT AVG(price) FROM books) AS above_avg FROM books WHERE price > (SELECT AVG(price) FROM books) ORDER BY price DESC, title;',
      'SELECT title, price, round((SELECT AVG(price) FROM books) - price, 2) AS above_avg FROM books WHERE price > (SELECT AVG(price) FROM books) ORDER BY price DESC, title;',
      'SELECT title, price, round(price - AVG(price), 2) AS above_avg FROM books GROUP BY id HAVING price > AVG(price) ORDER BY price DESC, title;',
    ],
  },
  {
    id: 'c8-latest-category-books',
    title: 'Latest Category Books',
    prompt: `For a "new arrivals" shelf, find the **most recently published book in each category** (categories without books are skipped).

Return \`category\` (the category name), \`title\` and \`published_date\`. If two books in the same category share the latest date, list both. Sort by category name, then \`title\`.`,
    dataset: 'bookstore',
    solution: `SELECT c.name AS category, b.title, b.published_date
FROM books AS b
JOIN categories AS c ON c.id = b.category_id
WHERE b.published_date = (
  SELECT MAX(b2.published_date)
  FROM books AS b2
  WHERE b2.category_id = b.category_id
)
ORDER BY c.name, b.title;`,
    check: { kind: 'result', ordered: true },
    hints: [
      "Each book must be compared with the latest date *in its own category*, so you need a correlated subquery.",
      "`(SELECT MAX(b2.published_date) FROM books AS b2 WHERE b2.category_id = b.category_id)` gives the latest date of the current book's category. ISO dates compare correctly as text, so MAX works on them.",
      'SELECT c.name AS category, b.title, b.published_date FROM books AS b JOIN categories AS c ON c.id = b.category_id WHERE b.published_date = (SELECT MAX(___) FROM books AS b2 WHERE ___) ORDER BY c.name, b.title;',
    ],
    explanation: `For each book, the correlated subquery finds the newest date among the books in the same category, and the book is kept only if it *is* that newest one. Comparing with equality keeps ties automatically, which matches the requirement to list both.

Sorting all books by date and taking the top 12 is a common shortcut that answers a different question ("the 12 newest books overall"): Fantasy takes three of the slots and Mystery, Programming and Web Development two each, crowding out five categories, History and Romance among them. In Chapter 9, window functions offer another way to pick the top row per group.`,
    difficulty: 'medium',
    wrongAnswers: [
      'SELECT c.name AS category, b.title, b.published_date FROM books AS b JOIN categories AS c ON c.id = b.category_id WHERE b.published_date = (SELECT MAX(published_date) FROM books) ORDER BY c.name, b.title;',
      'SELECT c.name AS category, b.title, b.published_date FROM books AS b JOIN categories AS c ON c.id = b.category_id WHERE b.published_date = (SELECT MIN(b2.published_date) FROM books AS b2 WHERE b2.category_id = b.category_id) ORDER BY c.name, b.title;',
      'SELECT category, title, published_date FROM (SELECT c.name AS category, b.title, b.published_date FROM books AS b JOIN categories AS c ON c.id = b.category_id ORDER BY b.published_date DESC LIMIT 12) AS newest ORDER BY category, title;',
      'SELECT c.name AS category, b.title, b.published_date FROM books AS b JOIN categories AS c ON c.id = b.category_id WHERE b.published_date = (SELECT MAX(b2.published_date) FROM books AS b2 WHERE b2.author_id = b.author_id) ORDER BY c.name, b.title;',
    ],
  },
  {
    id: 'c8-low-stock-by-category',
    title: 'Low Stock by Category',
    prompt: `Build a reorder report: list every book whose \`stock\` is **below the average stock of its own category**.

Return \`category\` (the category name), \`title\`, \`stock\` and \`category_avg\` — the category's average stock, rounded to **1 decimal**. Sort by category name, then \`stock\` (lowest first), then \`title\`.`,
    dataset: 'bookstore',
    solution: `WITH category_stock AS (
  SELECT category_id, AVG(stock) AS avg_stock
  FROM books
  GROUP BY category_id
)
SELECT
  c.name                 AS category,
  b.title,
  b.stock,
  round(cs.avg_stock, 1) AS category_avg
FROM books AS b
JOIN category_stock AS cs ON cs.category_id = b.category_id
JOIN categories AS c ON c.id = b.category_id
WHERE b.stock < cs.avg_stock
ORDER BY c.name, b.stock, b.title;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Compute each category\'s average stock once, then compare every book with the average of its category. A CTE (or a correlated subquery) does the first part.',
      'A CTE `category_stock` with `SELECT category_id, AVG(stock) AS avg_stock FROM books GROUP BY category_id`, joined to `books` on `category_id`, gives each book its category average. Compare with the unrounded average; round only for display.',
      'WITH category_stock AS (SELECT category_id, AVG(stock) AS avg_stock FROM books GROUP BY ___) SELECT c.name AS category, b.title, b.stock, round(___, 1) AS category_avg FROM books AS b JOIN category_stock AS cs ON ___ JOIN categories AS c ON c.id = b.category_id WHERE ___ ORDER BY c.name, b.stock, b.title;',
    ],
    explanation: `The CTE computes twelve averages in one pass; joining it back to \`books\` gives every book its own category's figure, so the comparison and the displayed average come from the same place. A correlated subquery in WHERE gives the same rows, but you'd need to repeat it to *show* the average.

\`AVG()\` matters here. \`SUM(stock) / COUNT(*)\` is integer division: Databases would average 33 instead of 33.6, and *Query Tuning Field Guide* (stock 33) would drop off the report. Rounding before comparing has a similar edge-case risk, so compare with the unrounded value and round only the column you display.`,
    difficulty: 'hard',
    wrongAnswers: [
      'SELECT c.name AS category, b.title, b.stock, round((SELECT AVG(stock) FROM books), 1) AS category_avg FROM books AS b JOIN categories AS c ON c.id = b.category_id WHERE b.stock < (SELECT AVG(stock) FROM books) ORDER BY c.name, b.stock, b.title;',
      'WITH category_stock AS (SELECT category_id, SUM(stock) / COUNT(*) AS avg_stock FROM books GROUP BY category_id) SELECT c.name AS category, b.title, b.stock, round(cs.avg_stock, 1) AS category_avg FROM books AS b JOIN category_stock AS cs ON cs.category_id = b.category_id JOIN categories AS c ON c.id = b.category_id WHERE b.stock < cs.avg_stock ORDER BY c.name, b.stock, b.title;',
      'WITH category_stock AS (SELECT category_id, AVG(stock) AS avg_stock FROM books GROUP BY category_id) SELECT c.name AS category, b.title, b.stock, cs.avg_stock AS category_avg FROM books AS b JOIN category_stock AS cs ON cs.category_id = b.category_id JOIN categories AS c ON c.id = b.category_id WHERE b.stock < cs.avg_stock ORDER BY c.name, b.stock, b.title;',
    ],
  },
  {
    id: 'c8-bestseller-rankings',
    title: 'Bestseller Rankings',
    prompt: `Publish the bestseller chart. For each book, count the units sold (the sum of \`quantity\`), using only orders whose status is **\`delivered\` or \`shipped\`**.

Return the **top 10** books as \`position\`, \`title\` and \`units\`. Position 1 is the book with the most units; books with the same number of units are ordered by \`title\` (A→Z) and still get **different** positions (1, 2, 3, … with no gaps). Sort by \`position\`.

*Window functions arrive in the next chapter; solve this with a CTE plus a correlated count.*`,
    dataset: 'bookstore',
    solution: `WITH sales AS (
  SELECT b.title, SUM(oi.quantity) AS units
  FROM order_items AS oi
  JOIN orders AS o ON o.id = oi.order_id
  JOIN books AS b ON b.id = oi.book_id
  WHERE o.status IN ('delivered', 'shipped')
  GROUP BY b.id, b.title
)
SELECT
  1 + (SELECT COUNT(*)
       FROM sales AS s2
       WHERE s2.units > s.units
          OR (s2.units = s.units AND s2.title < s.title)) AS position,
  s.title,
  s.units
FROM sales AS s
ORDER BY position
LIMIT 10;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Step 1: a CTE with units per book. Step 2: a book\'s position is 1 + the number of books that rank *ahead* of it.',
      'A book ranks ahead of `s` if it sold more units, or the same units with a title that sorts earlier: `s2.units > s.units OR (s2.units = s.units AND s2.title < s.title)`. Count those with a correlated subquery over the CTE.',
      "WITH sales AS (SELECT b.title, SUM(oi.quantity) AS units FROM order_items AS oi JOIN orders AS o ON o.id = oi.order_id JOIN books AS b ON b.id = oi.book_id WHERE ___ GROUP BY b.id, b.title) SELECT 1 + (SELECT COUNT(*) FROM sales AS s2 WHERE ___) AS position, s.title, s.units FROM sales AS s ORDER BY position LIMIT 10;",
    ],
    explanation: `The CTE does the aggregation once, and the correlated count turns "how many books beat me?" into a position. Including the title in the "beats me" test breaks ties: *Orbit of Glass* and *SQL from the Ground Up* both sold 24, so they take positions 2 and 3 in alphabetical order.

Counting only \`s2.units > s.units\` gives tied books the same position (2, 2, 4…), which is a different kind of ranking. Using \`status <> 'cancelled'\` would also count pending orders, which haven't shipped yet. In Chapter 9 this whole query becomes \`ROW_NUMBER() OVER (ORDER BY units DESC, title)\`.`,
    difficulty: 'hard',
    wrongAnswers: [
      "WITH sales AS (SELECT b.title, SUM(oi.quantity) AS units FROM order_items AS oi JOIN orders AS o ON o.id = oi.order_id JOIN books AS b ON b.id = oi.book_id WHERE o.status <> 'cancelled' GROUP BY b.id, b.title) SELECT 1 + (SELECT COUNT(*) FROM sales AS s2 WHERE s2.units > s.units OR (s2.units = s.units AND s2.title < s.title)) AS position, s.title, s.units FROM sales AS s ORDER BY position LIMIT 10;",
      "WITH sales AS (SELECT b.title, SUM(oi.quantity) AS units FROM order_items AS oi JOIN orders AS o ON o.id = oi.order_id JOIN books AS b ON b.id = oi.book_id WHERE o.status IN ('delivered', 'shipped') GROUP BY b.id, b.title) SELECT 1 + (SELECT COUNT(*) FROM sales AS s2 WHERE s2.units > s.units) AS position, s.title, s.units FROM sales AS s ORDER BY position, s.title LIMIT 10;",
      "WITH sales AS (SELECT b.title, SUM(oi.quantity) AS units FROM order_items AS oi JOIN orders AS o ON o.id = oi.order_id JOIN books AS b ON b.id = oi.book_id WHERE o.status IN ('delivered', 'shipped') GROUP BY b.id, b.title) SELECT title, units FROM sales ORDER BY units DESC, title LIMIT 10;",
      "WITH sales AS (SELECT b.title, SUM(oi.quantity) AS units FROM order_items AS oi JOIN orders AS o ON o.id = oi.order_id JOIN books AS b ON b.id = oi.book_id WHERE o.status IN ('delivered', 'shipped') GROUP BY b.id, b.title) SELECT 1 + (SELECT COUNT(*) FROM sales AS s2 WHERE s2.units > s.units OR (s2.units = s.units AND s2.title > s.title)) AS position, s.title, s.units FROM sales AS s ORDER BY position LIMIT 10;",
    ],
  },
  {
    id: 'c8-new-customer-analysis',
    title: 'New Customer Analysis',
    prompt: `Some customers bought as guests before creating an account, so their earliest orders can be dated *before* \`joined_at\`. Marketing wants to know which members placed their **first member order** soon after joining.

A customer's first member order is their earliest order that is **not cancelled** and is dated **on or after** their \`joined_at\`. Using a CTE that finds each customer's first member order date, list the customers whose first member order came **90 days or fewer** after joining.

Return \`id\`, \`customer\` (\`first_name\`, a space, \`last_name\`), \`joined_at\`, \`first_order\` (the date) and \`days_to_first_order\` (whole days). Sort by \`days_to_first_order\`, then \`id\`.`,
    dataset: 'bookstore',
    solution: `WITH first_member_orders AS (
  SELECT c.id AS customer_id, MIN(o.order_date) AS first_order
  FROM customers AS c
  JOIN orders AS o ON o.customer_id = c.id
  WHERE o.status <> 'cancelled'
    AND o.order_date >= c.joined_at
  GROUP BY c.id
)
SELECT
  c.id,
  c.first_name || ' ' || c.last_name                                       AS customer,
  c.joined_at,
  f.first_order,
  CAST(julianday(f.first_order) - julianday(c.joined_at) AS INTEGER)      AS days_to_first_order
FROM customers AS c
JOIN first_member_orders AS f ON f.customer_id = c.id
WHERE julianday(f.first_order) - julianday(c.joined_at) <= 90
ORDER BY days_to_first_order, c.id;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Find the first member order per customer in a CTE, then join it back to `customers` to measure the gap and filter.',
      "Inside the CTE, join `customers` to `orders` so you can apply both conditions *before* taking `MIN(o.order_date)`: `o.status <> 'cancelled' AND o.order_date >= c.joined_at`. The gap in days is `julianday(first_order) - julianday(joined_at)`.",
      "WITH first_member_orders AS (SELECT c.id AS customer_id, MIN(o.order_date) AS first_order FROM customers AS c JOIN orders AS o ON o.customer_id = c.id WHERE ___ AND ___ GROUP BY c.id) SELECT c.id, c.first_name || ' ' || c.last_name AS customer, c.joined_at, f.first_order, CAST(julianday(f.first_order) - julianday(c.joined_at) AS INTEGER) AS days_to_first_order FROM customers AS c JOIN first_member_orders AS f ON f.customer_id = c.id WHERE ___ <= 90 ORDER BY days_to_first_order, c.id;",
    ],
    explanation: `The order of operations is the whole challenge: filter first, then take the minimum. The CTE throws away cancelled orders and guest orders (dated before \`joined_at\`) and only then finds each customer's earliest remaining order.

If you take \`MIN(order_date)\` over *all* orders and filter afterwards, guest purchases win the minimum: you'd either get negative gaps or lose customers whose first member order came after an earlier guest order. Mila Jensen's gap is exactly 90 days, so \`< 90\` would wrongly drop her.`,
    difficulty: 'hard',
    wrongAnswers: [
      "WITH first_member_orders AS (SELECT c.id AS customer_id, MIN(o.order_date) AS first_order FROM customers AS c JOIN orders AS o ON o.customer_id = c.id WHERE o.status <> 'cancelled' GROUP BY c.id) SELECT c.id, c.first_name || ' ' || c.last_name AS customer, c.joined_at, f.first_order, CAST(julianday(f.first_order) - julianday(c.joined_at) AS INTEGER) AS days_to_first_order FROM customers AS c JOIN first_member_orders AS f ON f.customer_id = c.id WHERE julianday(f.first_order) - julianday(c.joined_at) <= 90 ORDER BY days_to_first_order, c.id;",
      "WITH first_member_orders AS (SELECT c.id AS customer_id, MIN(o.order_date) AS first_order FROM customers AS c JOIN orders AS o ON o.customer_id = c.id WHERE o.order_date >= c.joined_at GROUP BY c.id) SELECT c.id, c.first_name || ' ' || c.last_name AS customer, c.joined_at, f.first_order, CAST(julianday(f.first_order) - julianday(c.joined_at) AS INTEGER) AS days_to_first_order FROM customers AS c JOIN first_member_orders AS f ON f.customer_id = c.id WHERE julianday(f.first_order) - julianday(c.joined_at) <= 90 ORDER BY days_to_first_order, c.id;",
      "WITH first_member_orders AS (SELECT c.id AS customer_id, MIN(o.order_date) AS first_order FROM customers AS c JOIN orders AS o ON o.customer_id = c.id WHERE o.status <> 'cancelled' AND o.order_date >= c.joined_at GROUP BY c.id) SELECT c.id, c.first_name || ' ' || c.last_name AS customer, c.joined_at, f.first_order, CAST(julianday(f.first_order) - julianday(c.joined_at) AS INTEGER) AS days_to_first_order FROM customers AS c JOIN first_member_orders AS f ON f.customer_id = c.id WHERE julianday(f.first_order) - julianday(c.joined_at) < 90 ORDER BY days_to_first_order, c.id;",
      "WITH first_orders AS (SELECT customer_id, MIN(order_date) AS first_order FROM orders WHERE status <> 'cancelled' GROUP BY customer_id) SELECT c.id, c.first_name || ' ' || c.last_name AS customer, c.joined_at, f.first_order, CAST(julianday(f.first_order) - julianday(c.joined_at) AS INTEGER) AS days_to_first_order FROM customers AS c JOIN first_orders AS f ON f.customer_id = c.id WHERE f.first_order >= c.joined_at AND julianday(f.first_order) - julianday(c.joined_at) <= 90 ORDER BY days_to_first_order, c.id;",
    ],
  },
  {
    id: 'c8-daily-sales-report',
    title: 'Daily Sales Report',
    prompt: `Produce a daily sales report for **2024-10-21 to 2024-11-03 inclusive** (14 days). Every day must appear, even days with no sales. **Exclude cancelled orders.**

Return:

1. \`day\` (\`YYYY-MM-DD\`)
2. \`orders\`: the number of non-cancelled orders placed that day (\`0\` if none)
3. \`revenue\`: the total \`quantity * unit_price\` of those orders, rounded to 2 decimals (\`0\` if none)

Sort by \`day\`. Generate the list of days with a recursive CTE.`,
    dataset: 'bookstore',
    solution: `WITH RECURSIVE days(day) AS (
  SELECT '2024-10-21'
  UNION ALL
  SELECT date(day, '+1 day') FROM days WHERE day < '2024-11-03'
),
daily AS (
  SELECT o.order_date AS day,
         COUNT(DISTINCT o.id)              AS orders,
         SUM(oi.quantity * oi.unit_price)  AS revenue
  FROM orders AS o
  JOIN order_items AS oi ON oi.order_id = o.id
  WHERE o.status <> 'cancelled'
  GROUP BY o.order_date
)
SELECT d.day,
       COALESCE(s.orders, 0)            AS orders,
       round(COALESCE(s.revenue, 0), 2) AS revenue
FROM days AS d
LEFT JOIN daily AS s ON s.day = d.day
ORDER BY d.day;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Two CTEs: a recursive calendar of the 14 days, and the sales per day. Then LEFT JOIN the calendar to the sales so empty days survive.',
      "Filter cancelled orders *inside* the sales CTE, not after the LEFT JOIN (a WHERE on the joined columns would delete the empty days again). Turn the missing values into 0 with `COALESCE`.",
      "WITH RECURSIVE days(day) AS (SELECT '2024-10-21' UNION ALL SELECT date(day, '+1 day') FROM days WHERE ___), daily AS (SELECT o.order_date AS day, COUNT(DISTINCT o.id) AS orders, SUM(oi.quantity * oi.unit_price) AS revenue FROM orders AS o JOIN order_items AS oi ON oi.order_id = o.id WHERE ___ GROUP BY o.order_date) SELECT d.day, COALESCE(___, 0) AS orders, round(COALESCE(___, 0), 2) AS revenue FROM days AS d LEFT JOIN daily AS s ON s.day = d.day ORDER BY d.day;",
    ],
    explanation: `A sales table can only report days on which something happened. The recursive calendar supplies every day, and the LEFT JOIN keeps all of them, with NULLs where there were no sales, which COALESCE turns into zeros.

Two traps are planted in this range. On 2024-10-25 there were two orders, both cancelled: that day must show 0, which only works if the cancelled orders are removed *before* the join. And putting \`WHERE o.status <> 'cancelled'\` after a LEFT JOIN removes every day without orders, because their status is NULL, quietly turning the report back into "days with sales".`,
    difficulty: 'hard',
    wrongAnswers: [
      "WITH RECURSIVE days(day) AS (SELECT '2024-10-21' UNION ALL SELECT date(day, '+1 day') FROM days WHERE day < '2024-11-03'), daily AS (SELECT o.order_date AS day, COUNT(DISTINCT o.id) AS orders, SUM(oi.quantity * oi.unit_price) AS revenue FROM orders AS o JOIN order_items AS oi ON oi.order_id = o.id WHERE o.status <> 'cancelled' GROUP BY o.order_date) SELECT d.day, s.orders, round(s.revenue, 2) AS revenue FROM days AS d LEFT JOIN daily AS s ON s.day = d.day ORDER BY d.day;",
      "SELECT o.order_date AS day, COUNT(DISTINCT o.id) AS orders, round(SUM(oi.quantity * oi.unit_price), 2) AS revenue FROM orders AS o JOIN order_items AS oi ON oi.order_id = o.id WHERE o.status <> 'cancelled' AND o.order_date BETWEEN '2024-10-21' AND '2024-11-03' GROUP BY o.order_date ORDER BY day;",
      "WITH RECURSIVE days(day) AS (SELECT '2024-10-21' UNION ALL SELECT date(day, '+1 day') FROM days WHERE day < '2024-11-03'), daily AS (SELECT o.order_date AS day, COUNT(DISTINCT o.id) AS orders, SUM(oi.quantity * oi.unit_price) AS revenue FROM orders AS o JOIN order_items AS oi ON oi.order_id = o.id GROUP BY o.order_date) SELECT d.day, COALESCE(s.orders, 0) AS orders, round(COALESCE(s.revenue, 0), 2) AS revenue FROM days AS d LEFT JOIN daily AS s ON s.day = d.day ORDER BY d.day;",
      "WITH RECURSIVE days(day) AS (SELECT '2024-10-21' UNION ALL SELECT date(day, '+1 day') FROM days WHERE day < '2024-11-03') SELECT d.day, COUNT(DISTINCT o.id) AS orders, round(COALESCE(SUM(oi.quantity * oi.unit_price), 0), 2) AS revenue FROM days AS d LEFT JOIN orders AS o ON o.order_date = d.day LEFT JOIN order_items AS oi ON oi.order_id = o.id WHERE o.status <> 'cancelled' GROUP BY d.day ORDER BY d.day;",
      "WITH RECURSIVE days(day) AS (SELECT '2024-10-21' UNION ALL SELECT date(day, '+1 day') FROM days WHERE day <= '2024-11-03'), daily AS (SELECT o.order_date AS day, COUNT(DISTINCT o.id) AS orders, SUM(oi.quantity * oi.unit_price) AS revenue FROM orders AS o JOIN order_items AS oi ON oi.order_id = o.id WHERE o.status <> 'cancelled' GROUP BY o.order_date) SELECT d.day, COALESCE(s.orders, 0) AS orders, round(COALESCE(s.revenue, 0), 2) AS revenue FROM days AS d LEFT JOIN daily AS s ON s.day = d.day ORDER BY d.day;",
    ],
  },
];
