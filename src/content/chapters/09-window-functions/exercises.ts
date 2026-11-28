import type { Exercise } from '../../types';

/** Revenue per month from non-cancelled orders — reused by several solutions below. */
const MONTHLY_CTE = `WITH monthly AS (
  SELECT strftime('%Y-%m', o.order_date) AS month,
         SUM(oi.quantity * oi.unit_price) AS revenue
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.id
  WHERE o.status <> 'cancelled'
  GROUP BY month
)`;

export const exercises: Exercise[] = [
  // ── Lesson 1: what are they ─────────────────────────────────────────────
  {
    id: 'c9-diff-from-average',
    title: 'Above or below average?',
    prompt: `For **every** book, show:

- \`title\`
- \`price\`
- \`diff_from_avg\` — the book's price minus the average price of **all** books, rounded to 2 decimals (\`ROUND(..., 2)\`)

Sort by \`diff_from_avg\` from highest to lowest, then by \`title\`.`,
    dataset: 'bookstore',
    solution: `SELECT title,
       price,
       ROUND(price - AVG(price) OVER (), 2) AS diff_from_avg
FROM books
ORDER BY diff_from_avg DESC, title;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'You need the store-wide average on every row without collapsing the rows — that is a window function, not GROUP BY.',
      'An empty `OVER ()` makes the window "all rows". Subtract it from `price` inside ROUND.',
      'SELECT title, price, ROUND(price - ___(price) OVER (), 2) AS diff_from_avg FROM books ORDER BY ___ DESC, title;',
    ],
    explanation: `\`AVG(price) OVER ()\` computes the average across all 60 books and writes it on every row, so it can be used in arithmetic next to \`price\`. Without OVER, \`AVG(price)\` is an ordinary aggregate and the whole query collapses into a single row.

The alternative is a scalar subquery — \`price - (SELECT AVG(price) FROM books)\` — which gives the same answer here. The window version scales better once the comparison becomes "per category" or "per author".`,
    difficulty: 'easy',
    wrongAnswers: [
      'SELECT title, price, ROUND(price - AVG(price), 2) AS diff_from_avg FROM books ORDER BY diff_from_avg DESC, title;',
      'SELECT title, price, ROUND(price - AVG(price) OVER (PARTITION BY category_id), 2) AS diff_from_avg FROM books ORDER BY diff_from_avg DESC, title;',
      'SELECT title, price, ROUND(AVG(price) OVER () - price, 2) AS diff_from_avg FROM books ORDER BY diff_from_avg DESC, title;',
      'SELECT title, price, ROUND(price - AVG(price) OVER (), 2) AS diff_from_avg FROM books ORDER BY diff_from_avg, title;',
    ],
  },
  {
    id: 'c9-stock-share',
    title: 'Who fills the warehouse?',
    prompt: `The warehouse wants to know which titles take up the most shelf space. List the books that **each** account for **at least 3.5%** of all copies in stock across the whole store.

Return:

- \`title\`
- \`stock\`
- \`pct_of_stock\` — 100 × the book's stock ÷ the total stock of all books, rounded to 1 decimal

Filter on the *unrounded* percentage. Sort by \`stock\` descending, then \`title\`.`,
    dataset: 'bookstore',
    solution: `WITH shares AS (
  SELECT title,
         stock,
         100.0 * stock / SUM(stock) OVER () AS pct
  FROM books
)
SELECT title, stock, ROUND(pct, 1) AS pct_of_stock
FROM shares
WHERE pct >= 3.5
ORDER BY stock DESC, title;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'First compute each book\'s share of the total for **every** book, then filter. A window function cannot appear in WHERE.',
      'Put `100.0 * stock / SUM(stock) OVER ()` in a CTE as a column, then filter that column in the outer query. Use `100.0`, not `100`, to avoid integer division.',
      'WITH shares AS (SELECT title, stock, 100.0 * stock / SUM(stock) OVER () AS pct FROM books) SELECT title, stock, ROUND(pct, 1) AS pct_of_stock FROM shares WHERE ___ ORDER BY ___;',
    ],
    explanation: `Window functions are computed after WHERE, so \`WHERE 100.0 * stock / SUM(stock) OVER () >= 3.5\` is rejected ("misuse of window function"). Computing the share in a CTE turns it into an ordinary column the outer query can filter.

Two traps: filtering *before* the window (for example \`WHERE stock >= 49\` in the same query) makes \`SUM(stock) OVER ()\` total only the surviving rows, so every percentage is wrong. And \`100 * stock / SUM(...)\` is integer division in SQLite, which turns 3.83% into 3.`,
    difficulty: 'medium',
    wrongAnswers: [
      'SELECT title, stock, ROUND(100.0 * stock / SUM(stock) OVER (), 1) AS pct_of_stock FROM books WHERE 100.0 * stock / SUM(stock) OVER () >= 3.5 ORDER BY stock DESC, title;',
      'SELECT title, stock, ROUND(100.0 * stock / SUM(stock) OVER (), 1) AS pct_of_stock FROM books WHERE stock >= 49 ORDER BY stock DESC, title;',
      'WITH shares AS (SELECT title, stock, 100 * stock / SUM(stock) OVER () AS pct FROM books) SELECT title, stock, ROUND(pct, 1) AS pct_of_stock FROM shares WHERE pct >= 3.5 ORDER BY stock DESC, title;',
    ],
  },

  // ── Lesson 2: OVER and PARTITION BY ─────────────────────────────────────
  {
    id: 'c9-price-vs-category',
    title: 'Priced fairly for its shelf?',
    prompt: `For **every** book, show:

- \`category\` — the category name
- \`title\`
- \`price\`
- \`category_avg\` — the average price of the books in the same category, rounded to 2 decimals
- \`vs_category\` — the book's price minus that category average, rounded to 2 decimals

Sort by \`category\`, then \`vs_category\` descending, then \`title\`.`,
    dataset: 'bookstore',
    solution: `SELECT c.name AS category,
       b.title,
       b.price,
       ROUND(AVG(b.price) OVER (PARTITION BY b.category_id), 2) AS category_avg,
       ROUND(b.price - AVG(b.price) OVER (PARTITION BY b.category_id), 2) AS vs_category
FROM books b
JOIN categories c ON c.id = b.category_id
ORDER BY category, vs_category DESC, b.title;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Each book needs the average of *its own* category, and every book must stay in the result.',
      'Use `AVG(b.price) OVER (PARTITION BY b.category_id)` and join `categories` for the name.',
      'SELECT c.name AS category, b.title, b.price, ROUND(AVG(b.price) OVER (PARTITION BY ___), 2) AS category_avg, ROUND(b.price - ___, 2) AS vs_category FROM books b JOIN categories c ON ___ ORDER BY ___;',
    ],
    explanation: `PARTITION BY splits the books by category and computes the average separately inside each partition, while keeping all 60 rows. A GROUP BY would give one row per category and lose the titles.

You can write \`PARTITION BY c.name\` instead of \`b.category_id\` — category names are unique, so the partitions are identical. If several columns share the same window, the WINDOW clause (\`WINDOW cat AS (PARTITION BY b.category_id)\`) saves repeating it.`,
    difficulty: 'medium',
    wrongAnswers: [
      'SELECT c.name AS category, b.title, b.price, ROUND(AVG(b.price) OVER (), 2) AS category_avg, ROUND(b.price - AVG(b.price) OVER (), 2) AS vs_category FROM books b JOIN categories c ON c.id = b.category_id ORDER BY category, vs_category DESC, b.title;',
      'SELECT c.name AS category, b.title, b.price, ROUND(AVG(b.price) OVER (PARTITION BY b.author_id), 2) AS category_avg, ROUND(b.price - AVG(b.price) OVER (PARTITION BY b.author_id), 2) AS vs_category FROM books b JOIN categories c ON c.id = b.category_id ORDER BY category, vs_category DESC, b.title;',
      'SELECT c.name AS category, b.title, b.price, ROUND(AVG(b.price), 2) AS category_avg, ROUND(b.price - AVG(b.price), 2) AS vs_category FROM books b JOIN categories c ON c.id = b.category_id GROUP BY c.name ORDER BY category, vs_category DESC, b.title;',
      'SELECT c.name AS category, b.title, b.price, ROUND(AVG(b.price) OVER (PARTITION BY b.category_id ORDER BY b.price), 2) AS category_avg, ROUND(b.price - AVG(b.price) OVER (PARTITION BY b.category_id ORDER BY b.price), 2) AS vs_category FROM books b JOIN categories c ON c.id = b.category_id ORDER BY category, vs_category DESC, b.title;',
    ],
  },
  {
    id: 'c9-category-revenue-share',
    title: 'Category share of revenue',
    prompt: `For each category that has sales, show:

- \`category\` — the category name
- \`revenue\` — total of \`quantity * unit_price\` over **non-cancelled** orders, rounded to 2 decimals
- \`pct_of_total\` — the category's revenue as a percentage of the revenue of **all** categories (non-cancelled), rounded to 1 decimal

Sort by \`revenue\` from highest to lowest.`,
    dataset: 'bookstore',
    solution: `SELECT c.name AS category,
       ROUND(SUM(oi.quantity * oi.unit_price), 2) AS revenue,
       ROUND(100.0 * SUM(oi.quantity * oi.unit_price)
             / SUM(SUM(oi.quantity * oi.unit_price)) OVER (), 1) AS pct_of_total
FROM order_items oi
JOIN orders o     ON o.id = oi.order_id
JOIN books b      ON b.id = oi.book_id
JOIN categories c ON c.id = b.category_id
WHERE o.status <> 'cancelled'
GROUP BY c.name
ORDER BY revenue DESC;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Two steps: total the revenue per category (GROUP BY), then compare each category total with the sum of all category totals (a window over the grouped rows).',
      'Inside a grouped query, the grand total is `SUM(SUM(oi.quantity * oi.unit_price)) OVER ()`. Or put the GROUP BY in a CTE and use `SUM(revenue) OVER ()` outside.',
      'SELECT c.name AS category, ROUND(SUM(oi.quantity * oi.unit_price), 2) AS revenue, ROUND(100.0 * SUM(...) / SUM(SUM(...)) OVER (), 1) AS pct_of_total FROM order_items oi JOIN orders o ... JOIN books b ... JOIN categories c ... WHERE ___ GROUP BY c.name ORDER BY revenue DESC;',
    ],
    explanation: `GROUP BY runs first and produces one row per category. The window function then runs over those 12 grouped rows: the inner \`SUM\` is each category's revenue, and \`SUM(...) OVER ()\` adds those up into the store total.

The CTE version is equally good and many people find it easier to read:

\`\`\`sql
WITH cat AS (SELECT c.name AS category, SUM(oi.quantity * oi.unit_price) AS revenue FROM ... GROUP BY c.name)
SELECT category, ROUND(revenue, 2), ROUND(100.0 * revenue / SUM(revenue) OVER (), 1) FROM cat ORDER BY revenue DESC;
\`\`\`

Adding \`PARTITION BY c.name\` would be a mistake: each partition then holds a single category, and every share becomes 100%.`,
    difficulty: 'medium',
    wrongAnswers: [
      'SELECT c.name AS category, ROUND(SUM(oi.quantity * oi.unit_price), 2) AS revenue, ROUND(100.0 * SUM(oi.quantity * oi.unit_price) / SUM(SUM(oi.quantity * oi.unit_price)) OVER (), 1) AS pct_of_total FROM order_items oi JOIN books b ON b.id = oi.book_id JOIN categories c ON c.id = b.category_id GROUP BY c.name ORDER BY revenue DESC;',
      "SELECT c.name AS category, ROUND(SUM(oi.quantity * oi.unit_price), 2) AS revenue, ROUND(100.0 * SUM(oi.quantity * oi.unit_price) / SUM(SUM(oi.quantity * oi.unit_price)) OVER (PARTITION BY c.name), 1) AS pct_of_total FROM order_items oi JOIN orders o ON o.id = oi.order_id JOIN books b ON b.id = oi.book_id JOIN categories c ON c.id = b.category_id WHERE o.status <> 'cancelled' GROUP BY c.name ORDER BY revenue DESC;",
      "SELECT c.name AS category, ROUND(SUM(oi.quantity * oi.unit_price), 2) AS revenue, ROUND(100.0 * SUM(oi.quantity) / SUM(SUM(oi.quantity)) OVER (), 1) AS pct_of_total FROM order_items oi JOIN orders o ON o.id = oi.order_id JOIN books b ON b.id = oi.book_id JOIN categories c ON c.id = b.category_id WHERE o.status <> 'cancelled' GROUP BY c.name ORDER BY revenue DESC;",
    ],
  },

  // ── Lesson 3: ORDER BY in windows ───────────────────────────────────────
  {
    id: 'c9-running-revenue',
    title: 'Cumulative revenue for 2024',
    prompt: `Finance wants 2024's cumulative revenue, month by month. For each month of **2024**, return:

- \`month\` — formatted \`YYYY-MM\` (e.g. \`2024-03\`)
- \`revenue\` — that month's revenue (\`quantity * unit_price\`) from **non-cancelled** orders, rounded to 2 decimals
- \`running_total\` — revenue from January 2024 up to and including that month, rounded to 2 decimals

Sort by \`month\`.`,
    dataset: 'bookstore',
    solution: `WITH monthly AS (
  SELECT strftime('%Y-%m', o.order_date) AS month,
         SUM(oi.quantity * oi.unit_price) AS revenue
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.id
  WHERE o.status <> 'cancelled'
    AND o.order_date >= '2024-01-01'
    AND o.order_date <  '2025-01-01'
  GROUP BY month
)
SELECT month,
       ROUND(revenue, 2) AS revenue,
       ROUND(SUM(revenue) OVER (ORDER BY month), 2) AS running_total
FROM monthly
ORDER BY month;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'First get one row per month of 2024 with its revenue, then add a window that accumulates revenue in month order.',
      'Group by `strftime(\'%Y-%m\', o.order_date)` in a CTE (filter to 2024 and non-cancelled orders there), then use `SUM(revenue) OVER (ORDER BY month)`.',
      "WITH monthly AS (SELECT strftime('%Y-%m', o.order_date) AS month, SUM(oi.quantity * oi.unit_price) AS revenue FROM orders o JOIN order_items oi ON ___ WHERE ___ GROUP BY month) SELECT month, ROUND(revenue, 2) AS revenue, ROUND(SUM(revenue) OVER (ORDER BY ___), 2) AS running_total FROM monthly ORDER BY month;",
    ],
    explanation: `With ORDER BY inside OVER, \`SUM\` adds up every row from the start of the window to the current one. Each month appears once, so there are no ties and the default frame behaves like a simple running total.

Where you filter matters. Filtering to 2024 in the CTE makes the running total start in January 2024. If you computed the running total over all 24 months and only *then* kept the 2024 rows, January 2024 would already include all of 2023's revenue.`,
    difficulty: 'medium',
    wrongAnswers: [
      `${MONTHLY_CTE} SELECT month, ROUND(revenue, 2) AS revenue, ROUND(SUM(revenue) OVER (ORDER BY month), 2) AS running_total FROM monthly ORDER BY month;`,
      `${MONTHLY_CTE} SELECT * FROM (SELECT month, ROUND(revenue, 2) AS revenue, ROUND(SUM(revenue) OVER (ORDER BY month), 2) AS running_total FROM monthly) WHERE month LIKE '2024%' ORDER BY month;`,
      "WITH monthly AS (SELECT strftime('%Y-%m', o.order_date) AS month, SUM(oi.quantity * oi.unit_price) AS revenue FROM orders o JOIN order_items oi ON oi.order_id = o.id WHERE o.status <> 'cancelled' AND o.order_date >= '2024-01-01' GROUP BY month) SELECT month, ROUND(revenue, 2) AS revenue, ROUND(SUM(revenue) OVER (), 2) AS running_total FROM monthly ORDER BY month;",
      "WITH monthly AS (SELECT strftime('%Y-%m', o.order_date) AS month, SUM(oi.quantity * oi.unit_price) AS revenue FROM orders o JOIN order_items oi ON oi.order_id = o.id WHERE o.order_date >= '2024-01-01' GROUP BY month) SELECT month, ROUND(revenue, 2) AS revenue, ROUND(SUM(revenue) OVER (ORDER BY month), 2) AS running_total FROM monthly ORDER BY month;",
    ],
  },
  {
    id: 'c9-customer-running-spend',
    title: 'Lifetime spend, order by order',
    prompt: `Customers **25** and **35** are being considered for a loyalty tier. For each of their **non-cancelled** orders, show:

- \`customer_id\`
- \`order_id\`
- \`order_date\`
- \`order_total\` — sum of \`quantity * unit_price\` for that order, rounded to 2 decimals
- \`running_spend\` — the customer's total over this order and all their *earlier* orders, rounded to 2 decimals

"Earlier" means an earlier \`order_date\`, or the same date with a smaller order id. Sort by \`customer_id\`, \`order_date\`, \`order_id\`.`,
    dataset: 'bookstore',
    solution: `WITH order_totals AS (
  SELECT o.customer_id,
         o.id AS order_id,
         o.order_date,
         SUM(oi.quantity * oi.unit_price) AS total
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.id
  WHERE o.customer_id IN (25, 35)
    AND o.status <> 'cancelled'
  GROUP BY o.id
)
SELECT customer_id,
       order_id,
       order_date,
       ROUND(total, 2) AS order_total,
       ROUND(SUM(total) OVER (PARTITION BY customer_id
                              ORDER BY order_date, order_id), 2) AS running_spend
FROM order_totals
ORDER BY customer_id, order_date, order_id;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Total each order first (GROUP BY order), then run a cumulative sum that restarts for each customer.',
      'The window needs both PARTITION BY customer_id and an ORDER BY that is unique — customer 25 placed two orders on the same day.',
      'WITH order_totals AS (SELECT o.customer_id, o.id AS order_id, o.order_date, SUM(...) AS total FROM ... WHERE ... GROUP BY o.id) SELECT ..., ROUND(SUM(total) OVER (PARTITION BY ___ ORDER BY ___, ___), 2) AS running_spend FROM order_totals ORDER BY ...;',
    ],
    explanation: `PARTITION BY restarts the running total for each customer, and ORDER BY makes it cumulative.

The tie-breaker is the subtle part. Customer 25 placed orders 115 and 116 on 2024-02-11. With \`ORDER BY order_date\` alone, the default RANGE frame treats them as peers, so both rows show the same running spend — the total *after both orders*. Adding \`order_id\` to the window's ORDER BY makes every row unique, and the running spend increases one order at a time.`,
    difficulty: 'medium',
    wrongAnswers: [
      "WITH order_totals AS (SELECT o.customer_id, o.id AS order_id, o.order_date, SUM(oi.quantity * oi.unit_price) AS total FROM orders o JOIN order_items oi ON oi.order_id = o.id WHERE o.customer_id IN (25, 35) AND o.status <> 'cancelled' GROUP BY o.id) SELECT customer_id, order_id, order_date, ROUND(total, 2) AS order_total, ROUND(SUM(total) OVER (PARTITION BY customer_id ORDER BY order_date), 2) AS running_spend FROM order_totals ORDER BY customer_id, order_date, order_id;",
      "WITH order_totals AS (SELECT o.customer_id, o.id AS order_id, o.order_date, SUM(oi.quantity * oi.unit_price) AS total FROM orders o JOIN order_items oi ON oi.order_id = o.id WHERE o.customer_id IN (25, 35) AND o.status <> 'cancelled' GROUP BY o.id) SELECT customer_id, order_id, order_date, ROUND(total, 2) AS order_total, ROUND(SUM(total) OVER (ORDER BY order_date, order_id), 2) AS running_spend FROM order_totals ORDER BY customer_id, order_date, order_id;",
      'WITH order_totals AS (SELECT o.customer_id, o.id AS order_id, o.order_date, SUM(oi.quantity * oi.unit_price) AS total FROM orders o JOIN order_items oi ON oi.order_id = o.id WHERE o.customer_id IN (25, 35) GROUP BY o.id) SELECT customer_id, order_id, order_date, ROUND(total, 2) AS order_total, ROUND(SUM(total) OVER (PARTITION BY customer_id ORDER BY order_date, order_id), 2) AS running_spend FROM order_totals ORDER BY customer_id, order_date, order_id;',
    ],
  },

  // ── Lesson 4: ranking functions ─────────────────────────────────────────
  {
    id: 'c9-dense-price-rank',
    title: 'Price levels in tech',
    prompt: `For books in the **Programming**, **Databases** and **Data Science** categories (category ids 12, 13 and 14), show:

- \`category\` — the category name
- \`title\`
- \`price\`
- \`price_rank\` — the book's price position **within its own category**: the most expensive is 1, books with the same price share a rank, and no rank numbers are skipped

Sort by \`category\`, then \`price_rank\`, then \`title\`.`,
    dataset: 'bookstore',
    solution: `SELECT c.name AS category,
       b.title,
       b.price,
       DENSE_RANK() OVER (PARTITION BY b.category_id ORDER BY b.price DESC) AS price_rank
FROM books b
JOIN categories c ON c.id = b.category_id
WHERE b.category_id IN (12, 13, 14)
ORDER BY category, price_rank, b.title;`,
    check: { kind: 'result', ordered: true },
    hints: [
      '"Ties share a rank and no numbers are skipped" describes one specific ranking function.',
      'DENSE_RANK, partitioned by category and ordered by price from high to low.',
      'SELECT c.name AS category, b.title, b.price, DENSE_RANK() OVER (PARTITION BY ___ ORDER BY ___) AS price_rank FROM books b JOIN categories c ON c.id = b.category_id WHERE b.category_id IN (12, 13, 14) ORDER BY category, price_rank, b.title;',
    ],
    explanation: `In Databases two books cost 49.99, so both get rank 1. DENSE_RANK gives the next price (44.99) rank 2; RANK would give it 3 because two books are ahead of it, and ROW_NUMBER would give the two 49.99 books different numbers.

Notice that the window's ORDER BY has no tie-breaker here — on purpose. For RANK and DENSE_RANK, tied rows *should* tie. Only ROW_NUMBER needs a tie-breaker to be deterministic.`,
    difficulty: 'easy',
    wrongAnswers: [
      'SELECT c.name AS category, b.title, b.price, RANK() OVER (PARTITION BY b.category_id ORDER BY b.price DESC) AS price_rank FROM books b JOIN categories c ON c.id = b.category_id WHERE b.category_id IN (12, 13, 14) ORDER BY category, price_rank, b.title;',
      'SELECT c.name AS category, b.title, b.price, ROW_NUMBER() OVER (PARTITION BY b.category_id ORDER BY b.price DESC, b.title) AS price_rank FROM books b JOIN categories c ON c.id = b.category_id WHERE b.category_id IN (12, 13, 14) ORDER BY category, price_rank, b.title;',
      'SELECT c.name AS category, b.title, b.price, DENSE_RANK() OVER (ORDER BY b.price DESC) AS price_rank FROM books b JOIN categories c ON c.id = b.category_id WHERE b.category_id IN (12, 13, 14) ORDER BY category, price_rank, b.title;',
      'SELECT c.name AS category, b.title, b.price, DENSE_RANK() OVER (PARTITION BY b.category_id ORDER BY b.price) AS price_rank FROM books b JOIN categories c ON c.id = b.category_id WHERE b.category_id IN (12, 13, 14) ORDER BY category, price_rank, b.title;',
    ],
  },
  {
    id: 'c9-days-between-orders',
    title: 'How often does customer 35 order?',
    prompt: `Customer **35** is our most frequent buyer. For each of their **non-cancelled** orders, show:

- \`order_id\`
- \`order_date\`
- \`previous_order_date\` — the date of their previous non-cancelled order (NULL for the first one)
- \`days_since_previous\` — whole days between \`previous_order_date\` and \`order_date\`, as a number (NULL for the first one). \`julianday()\` turns a date into a day number.

Sort by \`order_date\`, then \`order_id\`.`,
    dataset: 'bookstore',
    solution: `WITH history AS (
  SELECT id,
         order_date,
         LAG(order_date) OVER (ORDER BY order_date, id) AS previous_order_date
  FROM orders
  WHERE customer_id = 35
    AND status <> 'cancelled'
)
SELECT id AS order_id,
       order_date,
       previous_order_date,
       CAST(julianday(order_date) - julianday(previous_order_date) AS INTEGER) AS days_since_previous
FROM history
ORDER BY order_date, order_id;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'You need a value from the *previous* row in date order — that is what LAG does.',
      'Filter to customer 35 and non-cancelled orders, then `LAG(order_date) OVER (ORDER BY order_date, id)`. Subtract the `julianday()` of the two dates.',
      'WITH history AS (SELECT id, order_date, LAG(___) OVER (ORDER BY ___, id) AS previous_order_date FROM orders WHERE ___) SELECT id AS order_id, order_date, previous_order_date, CAST(julianday(___) - julianday(___) AS INTEGER) AS days_since_previous FROM history ORDER BY order_date, order_id;',
    ],
    explanation: `LAG reads a column from the row before the current one in the window's order. The first order has no previous row, so LAG returns NULL and the subtraction stays NULL, which is the honest answer.

Because WHERE runs before the window, the cancelled orders (199 and 203) are gone before LAG looks, so order 205's previous order is 193, 21 days earlier. Including them would make it look as if the customer ordered 2 days apart. The CTE isn't strictly required — you could repeat the LAG expression inside \`julianday()\` — but it keeps the arithmetic readable.`,
    difficulty: 'medium',
    wrongAnswers: [
      "WITH history AS (SELECT id, order_date, LEAD(order_date) OVER (ORDER BY order_date, id) AS previous_order_date FROM orders WHERE customer_id = 35 AND status <> 'cancelled') SELECT id AS order_id, order_date, previous_order_date, CAST(julianday(order_date) - julianday(previous_order_date) AS INTEGER) AS days_since_previous FROM history ORDER BY order_date, order_id;",
      'WITH history AS (SELECT id, order_date, LAG(order_date) OVER (ORDER BY order_date, id) AS previous_order_date FROM orders WHERE customer_id = 35) SELECT id AS order_id, order_date, previous_order_date, CAST(julianday(order_date) - julianday(previous_order_date) AS INTEGER) AS days_since_previous FROM history ORDER BY order_date, order_id;',
      "WITH history AS (SELECT id, order_date, LAG(order_date) OVER (ORDER BY order_date, id) AS previous_order_date FROM orders WHERE customer_id = 35 AND status <> 'cancelled') SELECT id AS order_id, order_date, previous_order_date, CAST(julianday(previous_order_date) - julianday(order_date) AS INTEGER) AS days_since_previous FROM history ORDER BY order_date, order_id;",
    ],
  },

  // ── Lesson 5: window frames ─────────────────────────────────────────────
  {
    id: 'c9-moving-average',
    title: 'Three-month moving average',
    prompt: `Smooth out the monthly revenue swings. For **every** month in the data (2023-01 to 2024-12), return:

- \`month\` — formatted \`YYYY-MM\`
- \`revenue\` — that month's revenue from **non-cancelled** orders, rounded to 2 decimals
- \`moving_avg_3\` — the average monthly revenue of **this month and the two months before it**, rounded to 2 decimals. The first two months simply average the months available (one and two months).

Sort by \`month\`.`,
    dataset: 'bookstore',
    solution: `${MONTHLY_CTE}
SELECT month,
       ROUND(revenue, 2) AS revenue,
       ROUND(AVG(revenue) OVER (ORDER BY month
             ROWS BETWEEN 2 PRECEDING AND CURRENT ROW), 2) AS moving_avg_3
FROM monthly
ORDER BY month;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'A moving average needs a frame: a fixed number of rows ending at the current row.',
      'Build monthly revenue in a CTE, then `AVG(revenue) OVER (ORDER BY month ROWS BETWEEN ___ PRECEDING AND CURRENT ROW)`.',
      "WITH monthly AS (SELECT strftime('%Y-%m', o.order_date) AS month, SUM(oi.quantity * oi.unit_price) AS revenue FROM ... WHERE o.status <> 'cancelled' GROUP BY month) SELECT month, ROUND(revenue, 2) AS revenue, ROUND(AVG(revenue) OVER (ORDER BY month ROWS BETWEEN ___ AND ___), 2) AS moving_avg_3 FROM monthly ORDER BY month;",
    ],
    explanation: `\`ROWS BETWEEN 2 PRECEDING AND CURRENT ROW\` is a three-row frame that slides down the months. At the start of the data the frame simply contains fewer rows, so January 2023 averages one month and February two.

Without a frame clause, ORDER BY gives you the default "start to current row" frame — a *running* average of every month so far, which flattens out over time instead of following recent trends. \`RANGE BETWEEN 2 PRECEDING ...\` doesn't work here either: \`month\` is text, so RANGE can't measure "2 less than" and silently only matches rows with the same month.`,
    difficulty: 'medium',
    wrongAnswers: [
      `${MONTHLY_CTE} SELECT month, ROUND(revenue, 2) AS revenue, ROUND(AVG(revenue) OVER (ORDER BY month), 2) AS moving_avg_3 FROM monthly ORDER BY month;`,
      `${MONTHLY_CTE} SELECT month, ROUND(revenue, 2) AS revenue, ROUND(AVG(revenue) OVER (ORDER BY month ROWS BETWEEN 3 PRECEDING AND CURRENT ROW), 2) AS moving_avg_3 FROM monthly ORDER BY month;`,
      `${MONTHLY_CTE} SELECT month, ROUND(revenue, 2) AS revenue, ROUND(AVG(revenue) OVER (ORDER BY month ROWS BETWEEN 1 PRECEDING AND 1 FOLLOWING), 2) AS moving_avg_3 FROM monthly ORDER BY month;`,
      `${MONTHLY_CTE} SELECT month, ROUND(revenue, 2) AS revenue, ROUND(AVG(revenue) OVER (ORDER BY month RANGE BETWEEN 2 PRECEDING AND CURRENT ROW), 2) AS moving_avg_3 FROM monthly ORDER BY month;`,
    ],
  },
  {
    id: 'c9-others-average',
    title: 'Compared with the rest of the shelf',
    prompt: `For **every** book, show:

- \`category\` — the category name
- \`title\`
- \`price\`
- \`others_avg\` — the average price of the **other** books in the same category (not counting the book itself), rounded to 2 decimals

Sort by \`category\`, then \`title\`.`,
    dataset: 'bookstore',
    solution: `SELECT c.name AS category,
       b.title,
       b.price,
       ROUND(AVG(b.price) OVER (PARTITION BY b.category_id
             ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING
             EXCLUDE CURRENT ROW), 2) AS others_avg
FROM books b
JOIN categories c ON c.id = b.category_id
ORDER BY category, b.title;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'The window is the whole category partition, minus one row: the current one.',
      'Frame the whole partition with `ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING` and add an EXCLUDE clause.',
      'SELECT c.name AS category, b.title, b.price, ROUND(AVG(b.price) OVER (PARTITION BY b.category_id ROWS BETWEEN ___ AND ___ EXCLUDE ___), 2) AS others_avg FROM books b JOIN categories c ON c.id = b.category_id ORDER BY category, b.title;',
    ],
    explanation: `\`EXCLUDE CURRENT ROW\` removes exactly the current book from an otherwise full-partition frame, so each book is compared with its shelf-mates only.

A portable alternative that works in databases without EXCLUDE is arithmetic: \`(SUM(price) OVER w - price) / (COUNT(*) OVER w - 1)\`. Be careful with \`EXCLUDE TIES\` or \`EXCLUDE GROUP\`: without an ORDER BY every row in the partition is a peer, so those would remove everyone else (TIES) or everyone (GROUP).`,
    difficulty: 'medium',
    wrongAnswers: [
      'SELECT c.name AS category, b.title, b.price, ROUND(AVG(b.price) OVER (PARTITION BY b.category_id), 2) AS others_avg FROM books b JOIN categories c ON c.id = b.category_id ORDER BY category, b.title;',
      'SELECT c.name AS category, b.title, b.price, ROUND(AVG(b.price) OVER (PARTITION BY b.category_id ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING EXCLUDE TIES), 2) AS others_avg FROM books b JOIN categories c ON c.id = b.category_id ORDER BY category, b.title;',
      'SELECT c.name AS category, b.title, b.price, ROUND(AVG(b.price) OVER (PARTITION BY b.category_id ORDER BY b.price RANGE BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING EXCLUDE GROUP), 2) AS others_avg FROM books b JOIN categories c ON c.id = b.category_id ORDER BY category, b.title;',
      'SELECT c.name AS category, b.title, b.price, ROUND(AVG(b.price) OVER (ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING EXCLUDE CURRENT ROW), 2) AS others_avg FROM books b JOIN categories c ON c.id = b.category_id ORDER BY category, b.title;',
    ],
  },
];
