import type { Exercise } from '../../types';

export const exercises: Exercise[] = [
  // Lesson 1 — What are Subqueries?
  {
    id: 'c8-top-priced',
    title: 'The most expensive books',
    prompt: `Find the most expensive book(s) in the catalogue. If several books share the highest price, list them all.

Return \`title\` and \`price\`, sorted by \`title\`.`,
    dataset: 'bookstore',
    solution: `SELECT title, price
FROM books
WHERE price = (SELECT MAX(price) FROM books)
ORDER BY title;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'First you need the highest price; then you need every book with that price. A scalar subquery can supply the first part.',
      '`(SELECT MAX(price) FROM books)` returns a single value you can compare against in WHERE.',
      'SELECT title, price FROM books WHERE price = (SELECT ___ FROM books) ORDER BY title;',
    ],
    explanation: `The subquery computes the maximum once, and the outer query keeps every book equal to it — two books tie at 54.99.

\`ORDER BY price DESC LIMIT 1\` is the tempting shortcut, but it silently drops ties: it returns one of the two books and gives no hint that another exists. \`WHERE price = MAX(price)\` fails with "misuse of aggregate function", because WHERE looks at one row at a time.`,
    difficulty: 'easy',
    wrongAnswers: [
      'SELECT title, price FROM books ORDER BY price DESC, title LIMIT 1;',
      'SELECT title, price FROM books WHERE price = MAX(price) ORDER BY title;',
      'SELECT title, price FROM books WHERE price > (SELECT AVG(price) FROM books) ORDER BY title;',
    ],
  },
  {
    id: 'c8-idle-employees',
    title: 'Employees without orders',
    prompt: `List the employees who have **never been assigned an order**.

Return \`id\` and \`name\`, sorted by \`id\`.`,
    dataset: 'bookstore',
    solution: `SELECT e.id, e.name
FROM employees AS e
WHERE NOT EXISTS (
  SELECT 1 FROM orders AS o WHERE o.employee_id = e.id
)
ORDER BY e.id;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'You want employees for whom no matching row exists in `orders`. Remember that online orders have no employee: their `employee_id` is NULL.',
      'Use `NOT EXISTS (SELECT 1 FROM orders AS o WHERE o.employee_id = e.id)`, or `NOT IN` with the NULLs filtered out of the subquery.',
      'SELECT e.id, e.name FROM employees AS e WHERE NOT EXISTS (SELECT 1 FROM orders AS o WHERE ___) ORDER BY e.id;',
    ],
    explanation: `\`NOT EXISTS\` asks a yes/no question per employee and is unaffected by NULLs. The tempting \`WHERE id NOT IN (SELECT employee_id FROM orders)\` returns **nothing**, because the online orders put NULL into the list and \`id <> NULL\` is never true.

\`NOT IN (SELECT employee_id FROM orders WHERE employee_id IS NOT NULL)\` and \`LEFT JOIN orders ... WHERE o.id IS NULL\` are also correct.`,
    difficulty: 'medium',
    wrongAnswers: [
      'SELECT id, name FROM employees WHERE id NOT IN (SELECT employee_id FROM orders) ORDER BY id;',
      'SELECT id, name FROM employees WHERE id IN (SELECT employee_id FROM orders) ORDER BY id;',
      'SELECT e.id, e.name FROM employees AS e WHERE EXISTS (SELECT 1 FROM orders AS o WHERE o.employee_id = e.id) ORDER BY e.id;',
    ],
  },

  // Lesson 2 — Correlated Subqueries
  {
    id: 'c8-cheapest-in-category',
    title: 'Cheapest in each category',
    prompt: `For each category, find its cheapest book. If several books share a category's lowest price, list them all.

Return \`category_id\`, \`title\` and \`price\`, sorted by \`category_id\`, then \`title\`.`,
    dataset: 'bookstore',
    solution: `SELECT b.category_id, b.title, b.price
FROM books AS b
WHERE b.price = (
  SELECT MIN(b2.price)
  FROM books AS b2
  WHERE b2.category_id = b.category_id
)
ORDER BY b.category_id, b.title;`,
    check: { kind: 'result', ordered: true },
    hints: [
      "Each book must be compared with the minimum price *of its own category*, so the subquery has to know which book's category to look at.",
      'Alias the outer table `b` and the inner one `b2`, and correlate with `WHERE b2.category_id = b.category_id`.',
      'SELECT b.category_id, b.title, b.price FROM books AS b WHERE b.price = (SELECT MIN(b2.price) FROM books AS b2 WHERE ___) ORDER BY b.category_id, b.title;',
    ],
    explanation: `For every book, the correlated subquery computes the minimum price of that book's category, and the book survives if it matches. Ties survive too: Fantasy has three books at 14.99.

\`SELECT category_id, title, MIN(price) ... GROUP BY category_id\` looks shorter, and SQLite even fills \`title\` from a cheapest row, but it returns **one** row per category and loses the ties (and other databases reject the bare \`title\` outright).`,
    difficulty: 'medium',
    wrongAnswers: [
      'SELECT b.category_id, b.title, b.price FROM books AS b WHERE b.price = (SELECT MIN(price) FROM books) ORDER BY b.category_id, b.title;',
      'SELECT category_id, title, MIN(price) AS price FROM books GROUP BY category_id ORDER BY category_id, title;',
      'SELECT b.category_id, b.title, b.price FROM books AS b WHERE b.price < (SELECT AVG(b2.price) FROM books AS b2 WHERE b2.category_id = b.category_id) ORDER BY b.category_id, b.title;',
    ],
  },
  {
    id: 'c8-buyers-no-reviews',
    title: 'Buyers who never review',
    prompt: `The marketing team wants to invite buyers to write their first review. Find customers who have placed **at least one order** but have **never written a review**.

Return \`id\`, \`first_name\` and \`last_name\`, sorted by \`id\`.`,
    dataset: 'bookstore',
    solution: `SELECT c.id, c.first_name, c.last_name
FROM customers AS c
WHERE EXISTS (SELECT 1 FROM orders AS o WHERE o.customer_id = c.id)
  AND NOT EXISTS (SELECT 1 FROM reviews AS r WHERE r.customer_id = c.id)
ORDER BY c.id;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Two yes/no questions about each customer: do they have an order, and do they have a review?',
      'Combine `EXISTS (...)` for orders with `NOT EXISTS (...)` for reviews, each correlated on `c.id`.',
      'SELECT c.id, c.first_name, c.last_name FROM customers AS c WHERE EXISTS (SELECT 1 FROM orders AS o WHERE ___) AND NOT EXISTS (SELECT 1 FROM reviews AS r WHERE ___) ORDER BY c.id;',
    ],
    explanation: `Each EXISTS answers one question about the current customer, and AND combines them. Because EXISTS only checks whether a row is there, a customer with eight orders still appears once.

Joining \`customers\` to \`orders\` instead would produce one row per *order*, so you'd need DISTINCT. Checking only "no reviews" also returns the nine customers who have never ordered at all.`,
    difficulty: 'medium',
    wrongAnswers: [
      'SELECT c.id, c.first_name, c.last_name FROM customers AS c WHERE NOT EXISTS (SELECT 1 FROM reviews AS r WHERE r.customer_id = c.id) ORDER BY c.id;',
      'SELECT c.id, c.first_name, c.last_name FROM customers AS c JOIN orders AS o ON o.customer_id = c.id WHERE NOT EXISTS (SELECT 1 FROM reviews AS r WHERE r.customer_id = c.id) ORDER BY c.id;',
      'SELECT c.id, c.first_name, c.last_name FROM customers AS c WHERE EXISTS (SELECT 1 FROM orders AS o WHERE o.customer_id = c.id) AND EXISTS (SELECT 1 FROM reviews AS r WHERE r.customer_id = c.id) ORDER BY c.id;',
    ],
  },

  // Lesson 3 — Common Table Expressions
  {
    id: 'c8-top-spenders',
    title: 'Top spenders',
    prompt: `Find the store's biggest customers. Work in steps:

1. Each customer's **total spend**: the sum of \`quantity * unit_price\` over their orders that are **not cancelled**.
2. The **average** total spend, taken over the customers from step 1 (customers with at least one non-cancelled order).
3. The customers whose total spend is **more than twice** that average.

Return \`id\`, \`first_name\`, \`last_name\` and \`total_spend\` rounded to 2 decimals, sorted by total spend (highest first), then \`id\`.`,
    dataset: 'bookstore',
    solution: `WITH spend AS (
  SELECT o.customer_id, SUM(oi.quantity * oi.unit_price) AS total
  FROM orders AS o
  JOIN order_items AS oi ON oi.order_id = o.id
  WHERE o.status <> 'cancelled'
  GROUP BY o.customer_id
),
average AS (
  SELECT AVG(total) AS avg_total FROM spend
)
SELECT c.id, c.first_name, c.last_name, round(s.total, 2) AS total_spend
FROM spend AS s
JOIN customers AS c ON c.id = s.customer_id
WHERE s.total > 2 * (SELECT avg_total FROM average)
ORDER BY s.total DESC, c.id;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Turn each numbered step into a CTE: one for spend per customer, one for the average of those totals.',
      "`spend` groups non-cancelled order lines by `customer_id`; `average` is `SELECT AVG(total) FROM spend`. The final query joins `spend` to `customers` and compares with `2 * (SELECT avg_total FROM average)`.",
      "WITH spend AS (SELECT o.customer_id, SUM(___) AS total FROM orders AS o JOIN order_items AS oi ON oi.order_id = o.id WHERE ___ GROUP BY o.customer_id), average AS (SELECT AVG(total) AS avg_total FROM spend) SELECT c.id, c.first_name, c.last_name, round(s.total, 2) AS total_spend FROM spend AS s JOIN customers AS c ON c.id = s.customer_id WHERE ___ ORDER BY s.total DESC, c.id;",
    ],
    explanation: `The second CTE reads from the first, and the main query reads from both: three steps, top to bottom. The average customer spend is about 282, so the bar is about 565, and seven customers clear it.

The key is averaging the right thing. \`AVG(quantity * unit_price)\` over \`order_items\` averages *order lines* (about 35), not customers, which would let almost everyone through.`,
    difficulty: 'hard',
    wrongAnswers: [
      "WITH spend AS (SELECT o.customer_id, SUM(oi.quantity * oi.unit_price) AS total FROM orders AS o JOIN order_items AS oi ON oi.order_id = o.id GROUP BY o.customer_id), average AS (SELECT AVG(total) AS avg_total FROM spend) SELECT c.id, c.first_name, c.last_name, round(s.total, 2) AS total_spend FROM spend AS s JOIN customers AS c ON c.id = s.customer_id WHERE s.total > 2 * (SELECT avg_total FROM average) ORDER BY s.total DESC, c.id;",
      "WITH spend AS (SELECT o.customer_id, SUM(oi.quantity * oi.unit_price) AS total FROM orders AS o JOIN order_items AS oi ON oi.order_id = o.id WHERE o.status <> 'cancelled' GROUP BY o.customer_id), average AS (SELECT AVG(total) AS avg_total FROM spend) SELECT c.id, c.first_name, c.last_name, round(s.total, 2) AS total_spend FROM spend AS s JOIN customers AS c ON c.id = s.customer_id WHERE s.total > (SELECT avg_total FROM average) ORDER BY s.total DESC, c.id;",
      "WITH spend AS (SELECT o.customer_id, SUM(oi.quantity * oi.unit_price) AS total FROM orders AS o JOIN order_items AS oi ON oi.order_id = o.id WHERE o.status <> 'cancelled' GROUP BY o.customer_id) SELECT c.id, c.first_name, c.last_name, round(s.total, 2) AS total_spend FROM spend AS s JOIN customers AS c ON c.id = s.customer_id WHERE s.total > 2 * (SELECT AVG(quantity * unit_price) FROM order_items) ORDER BY s.total DESC, c.id;",
    ],
  },
  {
    id: 'c8-purge-cancelled-items',
    title: 'Purge old cancelled lines',
    prompt: `Housekeeping: delete the order lines (\`order_items\`) that belong to **cancelled orders placed in 2023**.

Keep the orders themselves, and leave every other order line untouched. Use a CTE to identify the orders.`,
    dataset: 'bookstore',
    solution: `WITH old_cancelled AS (
  SELECT id
  FROM orders
  WHERE status = 'cancelled'
    AND order_date < '2024-01-01'
)
DELETE FROM order_items
WHERE order_id IN (SELECT id FROM old_cancelled);`,
    check: {
      kind: 'state',
      probes: [
        { sql: 'SELECT COUNT(*) FROM order_items', label: 'exactly the lines of cancelled 2023 orders are removed' },
        {
          sql: "SELECT oi.id FROM order_items AS oi JOIN orders AS o ON o.id = oi.order_id WHERE o.status = 'cancelled' ORDER BY oi.id",
          label: 'lines of cancelled orders from 2024 are kept',
        },
        {
          sql: "SELECT COUNT(*) FROM order_items AS oi JOIN orders AS o ON o.id = oi.order_id WHERE o.status <> 'cancelled'",
          label: 'lines of orders that were not cancelled are untouched',
        },
        { sql: 'SELECT COUNT(*) FROM orders', label: 'no orders are deleted' },
      ],
    },
    hints: [
      'First describe the target orders in a CTE; then DELETE from `order_items` where the line belongs to one of them.',
      "The CTE selects `id` from `orders` with `status = 'cancelled'` and a 2023 date. The DELETE uses `WHERE order_id IN (SELECT id FROM your_cte)`.",
      "WITH old_cancelled AS (SELECT id FROM orders WHERE status = 'cancelled' AND ___) DELETE FROM order_items WHERE order_id IN (SELECT ___ FROM old_cancelled);",
    ],
    explanation: `The CTE answers "which orders?", and the DELETE answers "what happens to their lines?". You can test the CTE alone first: \`WITH old_cancelled AS (...) SELECT * FROM old_cancelled;\`.

Deleting the orders themselves would fail: \`order_items.order_id\` is a foreign key, and with foreign keys enforced, an order that still has lines can't be removed. And watch the date filter: \`strftime('%Y', order_date) = 2023\` compares text with a number and matches nothing, so the DELETE would quietly remove zero rows.`,
    difficulty: 'medium',
    wrongAnswers: [
      "WITH cancelled AS (SELECT id FROM orders WHERE status = 'cancelled') DELETE FROM order_items WHERE order_id IN (SELECT id FROM cancelled);",
      "WITH old_cancelled AS (SELECT id FROM orders WHERE status = 'cancelled' AND strftime('%Y', order_date) = 2023) DELETE FROM order_items WHERE order_id IN (SELECT id FROM old_cancelled);",
      "DELETE FROM orders WHERE status = 'cancelled' AND order_date < '2024-01-01';",
    ],
  },

  // Lesson 4 — Recursive CTEs
  {
    id: 'c8-month-starts',
    title: 'First day of every month',
    prompt: `Use a recursive CTE to generate the **first day of every month in 2025**: 12 rows, from \`2025-01-01\` to \`2025-12-01\`.

Return a single column with the dates, sorted from earliest to latest.`,
    dataset: 'bookstore',
    solution: `WITH RECURSIVE months(month_start) AS (
  SELECT '2025-01-01'
  UNION ALL
  SELECT date(month_start, '+1 month')
  FROM months
  WHERE month_start < '2025-12-01'
)
SELECT month_start
FROM months
ORDER BY month_start;`,
    check: { kind: 'result', ordered: true },
    hints: [
      "The anchor is the first date. The recursive member adds one month to the previous row's date.",
      "`date(month_start, '+1 month')` moves to the next month. Stop when the previous row has reached December.",
      "WITH RECURSIVE months(month_start) AS (SELECT '2025-01-01' UNION ALL SELECT date(month_start, ___) FROM months WHERE month_start < ___) SELECT month_start FROM months ORDER BY month_start;",
    ],
    explanation: `The stop condition is checked on the *previous* row: when \`month_start\` is \`2025-12-01\`, the condition \`< '2025-12-01'\` is false, so no January 2026 is produced. Using \`<=\` would generate a 13th row.

Adding \`'+30 days'\` instead of \`'+1 month'\` drifts off the 1st within a couple of months. Starting every step from the 1st also avoids the month-end overflow trap from the previous chapter.`,
    difficulty: 'easy',
    wrongAnswers: [
      "WITH RECURSIVE months(month_start) AS (SELECT '2025-01-01' UNION ALL SELECT date(month_start, '+1 month') FROM months WHERE month_start <= '2025-12-01') SELECT month_start FROM months ORDER BY month_start;",
      "WITH RECURSIVE months(month_start) AS (SELECT '2025-01-01' UNION ALL SELECT date(month_start, '+30 days') FROM months WHERE month_start < '2025-12-01') SELECT month_start FROM months ORDER BY month_start;",
      "SELECT date('2025-01-01', '+1 month') AS month_start ORDER BY month_start;",
    ],
  },
  {
    id: 'c8-martin-team',
    title: "Martin's whole team",
    prompt: `List everyone who reports to **Martin Osei** (employee \`id\` 2), directly or indirectly. Don't include Martin himself.

Return \`name\` and \`level\`, where level 1 means a direct report of Martin, level 2 reports to a level-1 person, and so on. Sort by \`level\`, then \`name\`.`,
    dataset: 'bookstore',
    solution: `WITH RECURSIVE team(id, name, level) AS (
  SELECT id, name, 1
  FROM employees
  WHERE manager_id = 2
  UNION ALL
  SELECT e.id, e.name, t.level + 1
  FROM employees AS e
  JOIN team AS t ON e.manager_id = t.id
)
SELECT name, level
FROM team
ORDER BY level, name;`,
    check: { kind: 'result', ordered: true },
    hints: [
      "The anchor is Martin's direct reports (their `manager_id` is 2), at level 1.",
      'The recursive member joins `employees` to the CTE on `e.manager_id = t.id` and adds 1 to the level.',
      'WITH RECURSIVE team(id, name, level) AS (SELECT id, name, 1 FROM employees WHERE ___ UNION ALL SELECT e.id, e.name, ___ FROM employees AS e JOIN team AS t ON ___) SELECT name, level FROM team ORDER BY level, name;',
    ],
    explanation: `Starting the anchor at Martin's direct reports (rather than at Martin) leaves him out and makes level 1 mean "direct report". Each round then finds the reports of the previous round: Aisha and Pavel at level 1, their four sales associates at level 2.

Alternatively, anchor on \`WHERE id = 2\` with level 0 and filter \`WHERE level > 0\` at the end. Either way, the query keeps working if the team grows deeper.`,
    difficulty: 'medium',
    wrongAnswers: [
      'SELECT name, 1 AS level FROM employees WHERE manager_id = 2 ORDER BY level, name;',
      'WITH RECURSIVE team(id, name, level) AS (SELECT id, name, 0 FROM employees WHERE id = 2 UNION ALL SELECT e.id, e.name, t.level + 1 FROM employees AS e JOIN team AS t ON e.manager_id = t.id) SELECT name, level FROM team ORDER BY level, name;',
      'WITH RECURSIVE team(id, name, level) AS (SELECT id, name, 0 FROM employees WHERE manager_id = 2 UNION ALL SELECT e.id, e.name, t.level + 1 FROM employees AS e JOIN team AS t ON e.manager_id = t.id) SELECT name, level FROM team ORDER BY level, name;',
    ],
  },
];
