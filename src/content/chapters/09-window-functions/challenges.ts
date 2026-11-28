import type { Exercise } from '../../types';

/** Units sold per book (non-cancelled orders), with its category name. */
const SOLD_CTE = `WITH sold AS (
  SELECT c.name AS category,
         b.title,
         SUM(oi.quantity) AS units_sold
  FROM order_items oi
  JOIN orders o     ON o.id = oi.order_id
  JOIN books b      ON b.id = oi.book_id
  JOIN categories c ON c.id = b.category_id
  WHERE o.status <> 'cancelled'
  GROUP BY b.id
)`;

/** Revenue per (category, author) pair from non-cancelled orders. */
const AUTHOR_CAT_CTE = `WITH pair AS (
  SELECT c.name AS category,
         a.name AS author,
         SUM(oi.quantity * oi.unit_price) AS revenue
  FROM order_items oi
  JOIN orders o     ON o.id = oi.order_id
  JOIN books b      ON b.id = oi.book_id
  JOIN authors a    ON a.id = b.author_id
  JOIN categories c ON c.id = b.category_id
  WHERE o.status <> 'cancelled'
  GROUP BY c.name, a.name
)`;

/** Copies sold and revenue per author in 2024 (non-cancelled orders). */
const AUTHOR_2024_CTE = `WITH sales AS (
  SELECT a.name AS author,
         SUM(oi.quantity) AS units_sold,
         SUM(oi.quantity * oi.unit_price) AS revenue
  FROM order_items oi
  JOIN orders o  ON o.id = oi.order_id
  JOIN books b   ON b.id = oi.book_id
  JOIN authors a ON a.id = b.author_id
  WHERE o.status <> 'cancelled'
    AND o.order_date >= '2024-01-01'
    AND o.order_date <  '2025-01-01'
  GROUP BY a.id
)`;

const MONTHLY_ALL_CTE = `WITH monthly AS (
  SELECT strftime('%Y-%m', o.order_date) AS month,
         SUM(oi.quantity * oi.unit_price) AS revenue
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.id
  WHERE o.status <> 'cancelled'
  GROUP BY month
)`;

const Q4_CTE = `WITH order_revenue AS (
  SELECT o.id AS order_id,
         o.customer_id,
         o.order_date,
         SUM(oi.quantity * oi.unit_price) AS revenue
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.id
  WHERE o.status <> 'cancelled'
    AND o.order_date BETWEEN '2024-10-01' AND '2024-12-31'
  GROUP BY o.id
)`;

export const challenges: Exercise[] = [
  {
    id: 'c9-basic-sales-metrics',
    title: 'Basic Sales Metrics',
    prompt: `The sales team is reviewing **Q4 2024** (1 October – 31 December 2024). For every **non-cancelled** order placed in that period, return one row with:

| column | meaning |
|---|---|
| \`order_id\` | the order |
| \`customer_id\` | who placed it |
| \`order_date\` | when |
| \`order_revenue\` | sum of \`quantity * unit_price\` over the order's items |
| \`customer_q4_total\` | that customer's revenue across **all** their orders in this result |
| \`q4_total\` | the revenue of **all** orders in this result |
| \`pct_of_q4\` | \`order_revenue\` as a percentage of \`q4_total\`, rounded to 1 decimal |

Round the three money columns to 2 decimals. Sort by \`customer_id\`, then \`order_date\`, then \`order_id\`.`,
    dataset: 'bookstore',
    solution: `${Q4_CTE}
SELECT order_id,
       customer_id,
       order_date,
       ROUND(revenue, 2) AS order_revenue,
       ROUND(SUM(revenue) OVER (PARTITION BY customer_id), 2) AS customer_q4_total,
       ROUND(SUM(revenue) OVER (), 2) AS q4_total,
       ROUND(100.0 * revenue / SUM(revenue) OVER (), 1) AS pct_of_q4
FROM order_revenue
ORDER BY customer_id, order_date, order_id;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Work in two steps: first one row per order with its revenue, then add windows over those order rows.',
      'GROUP BY the order in a CTE. Then `SUM(revenue) OVER (PARTITION BY customer_id)` gives the customer total and `SUM(revenue) OVER ()` the grand total.',
      `WITH order_revenue AS (SELECT o.id AS order_id, o.customer_id, o.order_date, SUM(oi.quantity * oi.unit_price) AS revenue FROM orders o JOIN order_items oi ON ___ WHERE ___ AND o.order_date BETWEEN ___ AND ___ GROUP BY o.id)
SELECT order_id, customer_id, order_date, ROUND(revenue, 2), ROUND(SUM(revenue) OVER (PARTITION BY ___), 2), ROUND(SUM(revenue) OVER (), 2), ROUND(100.0 * revenue / ___, 1) FROM order_revenue ORDER BY ...;`,
    ],
    explanation: `Two different windows sit side by side on each order row: one partitioned by customer, one over everything. Neither has an ORDER BY, so each covers its whole partition and gives a total rather than a running total.

The order-level GROUP BY has to happen first. If you applied the windows directly to the line items you'd get one row per *item*, not per order. You can also do it in a single query with nested aggregates — \`SUM(SUM(oi.quantity * oi.unit_price)) OVER (PARTITION BY o.customer_id)\` — because windows run after GROUP BY.

Q4 2024 brought in 1,253.66 from 25 orders. Customer 17's single order on 18 November was 13.6% of the whole quarter.`,
    difficulty: 'medium',
    wrongAnswers: [
      `${Q4_CTE} SELECT order_id, customer_id, order_date, ROUND(revenue, 2) AS order_revenue, ROUND(SUM(revenue) OVER (PARTITION BY customer_id ORDER BY order_date, order_id), 2) AS customer_q4_total, ROUND(SUM(revenue) OVER (), 2) AS q4_total, ROUND(100.0 * revenue / SUM(revenue) OVER (), 1) AS pct_of_q4 FROM order_revenue ORDER BY customer_id, order_date, order_id;`,
      "WITH order_revenue AS (SELECT o.id AS order_id, o.customer_id, o.order_date, SUM(oi.quantity * oi.unit_price) AS revenue FROM orders o JOIN order_items oi ON oi.order_id = o.id WHERE o.order_date BETWEEN '2024-10-01' AND '2024-12-31' GROUP BY o.id) SELECT order_id, customer_id, order_date, ROUND(revenue, 2) AS order_revenue, ROUND(SUM(revenue) OVER (PARTITION BY customer_id), 2) AS customer_q4_total, ROUND(SUM(revenue) OVER (), 2) AS q4_total, ROUND(100.0 * revenue / SUM(revenue) OVER (), 1) AS pct_of_q4 FROM order_revenue ORDER BY customer_id, order_date, order_id;",
      "SELECT o.id AS order_id, o.customer_id, o.order_date, ROUND(oi.quantity * oi.unit_price, 2) AS order_revenue, ROUND(SUM(oi.quantity * oi.unit_price) OVER (PARTITION BY o.customer_id), 2) AS customer_q4_total, ROUND(SUM(oi.quantity * oi.unit_price) OVER (), 2) AS q4_total, ROUND(100.0 * oi.quantity * oi.unit_price / SUM(oi.quantity * oi.unit_price) OVER (), 1) AS pct_of_q4 FROM orders o JOIN order_items oi ON oi.order_id = o.id WHERE o.status <> 'cancelled' AND o.order_date BETWEEN '2024-10-01' AND '2024-12-31' ORDER BY o.customer_id, o.order_date, o.id;",
      `${Q4_CTE} SELECT order_id, customer_id, order_date, ROUND(revenue, 2) AS order_revenue, ROUND(SUM(revenue) OVER (PARTITION BY customer_id), 2) AS customer_q4_total, ROUND(SUM(revenue) OVER (), 2) AS q4_total, ROUND(100.0 * revenue / SUM(revenue) OVER (PARTITION BY customer_id), 1) AS pct_of_q4 FROM order_revenue ORDER BY customer_id, order_date, order_id;`,
    ],
  },
  {
    id: 'c9-bestseller-comparison',
    title: 'Bestseller Comparison',
    prompt: `How far behind its category's bestseller is each book? Count copies sold from **non-cancelled** orders only, and include only books that sold at least one such copy.

Return:

- \`category\` — the category name
- \`title\`
- \`units_sold\` — total \`quantity\` sold of this book
- \`bestseller\` — the title of the best-selling book in the same category (if two books ever tie on units, the alphabetically first title counts as the bestseller)
- \`units_behind\` — the bestseller's units minus this book's units (0 for the bestseller itself)

Sort by \`category\`, then \`units_sold\` descending, then \`title\`.`,
    dataset: 'bookstore',
    solution: `${SOLD_CTE}
SELECT category,
       title,
       units_sold,
       FIRST_VALUE(title) OVER (PARTITION BY category
                                ORDER BY units_sold DESC, title) AS bestseller,
       MAX(units_sold) OVER (PARTITION BY category) - units_sold AS units_behind
FROM sold
ORDER BY category, units_sold DESC, title;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Start with one row per book and its units sold (GROUP BY the book, non-cancelled orders only). Then compare each row with the top row of its category.',
      'FIRST_VALUE(title) over the category ordered by units descending (with a title tie-breaker) names the bestseller; MAX(units_sold) over the category gives its units.',
      `WITH sold AS (SELECT c.name AS category, b.title, SUM(oi.quantity) AS units_sold FROM order_items oi JOIN orders o ... JOIN books b ... JOIN categories c ... WHERE ___ GROUP BY b.id)
SELECT category, title, units_sold, FIRST_VALUE(title) OVER (PARTITION BY category ORDER BY ___, ___) AS bestseller, MAX(units_sold) OVER (PARTITION BY ___) - units_sold AS units_behind FROM sold ORDER BY ...;`,
    ],
    explanation: `FIRST_VALUE with \`ORDER BY units_sold DESC, title\` picks the top seller of each category, and the tie-breaker makes the choice deterministic. FIRST_VALUE works with the default frame because the first row of the partition is always inside it.

The tempting alternative, \`LAST_VALUE(title) OVER (PARTITION BY category ORDER BY units_sold)\`, quietly returns each row's *own* title: the default frame ends at the current row (and its peers), so the "last" row is the current one. It only works with \`ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING\`.

\`MAX(units_sold) OVER (PARTITION BY category)\` has no ORDER BY, so its frame is the whole category — exactly what "the bestseller's units" needs.`,
    difficulty: 'medium',
    wrongAnswers: [
      `${SOLD_CTE} SELECT category, title, units_sold, LAST_VALUE(title) OVER (PARTITION BY category ORDER BY units_sold, title) AS bestseller, MAX(units_sold) OVER (PARTITION BY category) - units_sold AS units_behind FROM sold ORDER BY category, units_sold DESC, title;`,
      `${SOLD_CTE} SELECT category, title, units_sold, FIRST_VALUE(title) OVER (PARTITION BY category ORDER BY units_sold DESC, title) AS bestseller, MAX(units_sold) OVER () - units_sold AS units_behind FROM sold ORDER BY category, units_sold DESC, title;`,
      `${SOLD_CTE} SELECT category, title, units_sold, FIRST_VALUE(title) OVER (PARTITION BY category ORDER BY units_sold, title) AS bestseller, MAX(units_sold) OVER (PARTITION BY category) - units_sold AS units_behind FROM sold ORDER BY category, units_sold DESC, title;`,
      "WITH sold AS (SELECT c.name AS category, b.title, SUM(oi.quantity) AS units_sold FROM order_items oi JOIN books b ON b.id = oi.book_id JOIN categories c ON c.id = b.category_id GROUP BY b.id) SELECT category, title, units_sold, FIRST_VALUE(title) OVER (PARTITION BY category ORDER BY units_sold DESC, title) AS bestseller, MAX(units_sold) OVER (PARTITION BY category) - units_sold AS units_behind FROM sold ORDER BY category, units_sold DESC, title;",
    ],
  },
  {
    id: 'c9-author-category-sales',
    title: 'Author Category Sales',
    prompt: `Authors often write in more than one category. For every (category, author) pair with sales from **non-cancelled** orders, return:

- \`category\` — the category name
- \`author\` — the author's name
- \`revenue\` — revenue (\`quantity * unit_price\`) from this author's books in this category, rounded to 2 decimals
- \`pct_of_category\` — this revenue as a percentage of the **category's** total revenue, rounded to 1 decimal
- \`pct_of_author\` — this revenue as a percentage of the **author's** total revenue across all categories, rounded to 1 decimal

Sort by \`category\`, then \`revenue\` descending, then \`author\`.`,
    dataset: 'bookstore',
    solution: `${AUTHOR_CAT_CTE}
SELECT category,
       author,
       ROUND(revenue, 2) AS revenue,
       ROUND(100.0 * revenue / SUM(revenue) OVER (PARTITION BY category), 1) AS pct_of_category,
       ROUND(100.0 * revenue / SUM(revenue) OVER (PARTITION BY author), 1)   AS pct_of_author
FROM pair
ORDER BY category, revenue DESC, author;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Aggregate to one row per (category, author) first. Then each share is that row divided by a total over a *different* group.',
      'Two windows on the same row: `SUM(revenue) OVER (PARTITION BY category)` and `SUM(revenue) OVER (PARTITION BY author)`.',
      `WITH pair AS (SELECT c.name AS category, a.name AS author, SUM(oi.quantity * oi.unit_price) AS revenue FROM ... WHERE ___ GROUP BY c.name, a.name)
SELECT category, author, ROUND(revenue, 2) AS revenue, ROUND(100.0 * revenue / SUM(revenue) OVER (PARTITION BY ___), 1) AS pct_of_category, ROUND(100.0 * revenue / SUM(revenue) OVER (PARTITION BY ___), 1) AS pct_of_author FROM pair ORDER BY ...;`,
    ],
    explanation: `Each row is one (category, author) pair, and the two percentages divide the same number by totals over two different partitions. That's the strength of windows: one row can be compared with several groupings at once, without separate GROUP BY queries joined back together.

Reading the result: Mara Okonkwo earns 58.8% of all Data Science revenue, and Data Science is 74.3% of her own revenue (the rest comes from Science). Grace Holloway accounts for 75.8% of Mystery and 100% of her revenue is Mystery.

Mixing the partitions up — dividing by the author total in the category column — still produces tidy-looking percentages, so check one row by hand when you write queries like this.`,
    difficulty: 'hard',
    wrongAnswers: [
      `${AUTHOR_CAT_CTE} SELECT category, author, ROUND(revenue, 2) AS revenue, ROUND(100.0 * revenue / SUM(revenue) OVER (PARTITION BY author), 1) AS pct_of_category, ROUND(100.0 * revenue / SUM(revenue) OVER (PARTITION BY category), 1) AS pct_of_author FROM pair ORDER BY category, revenue DESC, author;`,
      `${AUTHOR_CAT_CTE} SELECT category, author, ROUND(revenue, 2) AS revenue, ROUND(100.0 * revenue / SUM(revenue) OVER (PARTITION BY category), 1) AS pct_of_category, ROUND(100.0 * revenue / SUM(revenue) OVER (), 1) AS pct_of_author FROM pair ORDER BY category, revenue DESC, author;`,
      "WITH pair AS (SELECT c.name AS category, a.name AS author, SUM(oi.quantity * oi.unit_price) AS revenue FROM order_items oi JOIN books b ON b.id = oi.book_id JOIN authors a ON a.id = b.author_id JOIN categories c ON c.id = b.category_id GROUP BY c.name, a.name) SELECT category, author, ROUND(revenue, 2) AS revenue, ROUND(100.0 * revenue / SUM(revenue) OVER (PARTITION BY category), 1) AS pct_of_category, ROUND(100.0 * revenue / SUM(revenue) OVER (PARTITION BY author), 1) AS pct_of_author FROM pair ORDER BY category, revenue DESC, author;",
    ],
  },
  {
    id: 'c9-top-authors',
    title: 'Top Authors',
    prompt: `Marketing wants to feature the best-selling authors of **2024** — the top three *sales levels* by copies sold. Count \`quantity\` from **non-cancelled** orders dated in 2024.

Rank authors by copies sold, highest first, so that authors with the same number of copies **share a rank and no rank numbers are skipped**. Return every author whose rank is 1, 2 or 3 (that can be more than three people), with:

- \`sales_rank\`
- \`author\` — the author's name
- \`units_sold\`
- \`revenue\` — their 2024 revenue (\`quantity * unit_price\`), rounded to 2 decimals

Sort by \`sales_rank\`, then \`author\`.`,
    dataset: 'bookstore',
    solution: `${AUTHOR_2024_CTE},
ranked AS (
  SELECT author,
         units_sold,
         revenue,
         DENSE_RANK() OVER (ORDER BY units_sold DESC) AS sales_rank
  FROM sales
)
SELECT sales_rank, author, units_sold, ROUND(revenue, 2) AS revenue
FROM ranked
WHERE sales_rank <= 3
ORDER BY sales_rank, author;`,
    check: { kind: 'result', ordered: true },
    hints: [
      '"Share a rank and no numbers skipped" points to one ranking function. Rank first, then filter — and remember a window can\'t be filtered in WHERE directly.',
      'Aggregate 2024 sales per author in a CTE, rank them with DENSE_RANK in a second CTE, then keep `sales_rank <= 3`.',
      `WITH sales AS (SELECT a.name AS author, SUM(oi.quantity) AS units_sold, SUM(oi.quantity * oi.unit_price) AS revenue FROM ... WHERE ___ GROUP BY a.id),
ranked AS (SELECT author, units_sold, revenue, ___() OVER (ORDER BY ___) AS sales_rank FROM sales)
SELECT sales_rank, author, units_sold, ROUND(revenue, 2) AS revenue FROM ranked WHERE ___ ORDER BY sales_rank, author;`,
    ],
    explanation: `Grace Holloway and Noah Whitfield both sold 20 copies in 2024, tied behind Mara Okonkwo's 21. DENSE_RANK gives them both rank 2 and Arjun Mehta (19 copies) rank 3, so four authors make the list.

With RANK, the tied pair both get rank 2 but Arjun Mehta gets rank 4 — three authors are ahead of him — so he drops off the list. \`ORDER BY units_sold DESC LIMIT 3\` or ROW_NUMBER would cut one of the tied authors arbitrarily — exactly the kind of silent unfairness the ranking functions exist to avoid. Decide up front how ties should be treated, and say so in the report.

Group by \`a.id\` rather than \`a.name\`: two different authors could share a name.`,
    difficulty: 'medium',
    wrongAnswers: [
      `${AUTHOR_2024_CTE}, ranked AS (SELECT author, units_sold, revenue, RANK() OVER (ORDER BY units_sold DESC) AS sales_rank FROM sales) SELECT sales_rank, author, units_sold, ROUND(revenue, 2) AS revenue FROM ranked WHERE sales_rank <= 3 ORDER BY sales_rank, author;`,
      `${AUTHOR_2024_CTE}, ranked AS (SELECT author, units_sold, revenue, ROW_NUMBER() OVER (ORDER BY units_sold DESC, author) AS sales_rank FROM sales) SELECT sales_rank, author, units_sold, ROUND(revenue, 2) AS revenue FROM ranked WHERE sales_rank <= 3 ORDER BY sales_rank, author;`,
      `${AUTHOR_2024_CTE} SELECT DENSE_RANK() OVER (ORDER BY units_sold DESC) AS sales_rank, author, units_sold, ROUND(revenue, 2) AS revenue FROM sales ORDER BY sales_rank, author LIMIT 3;`,
      "WITH sales AS (SELECT a.name AS author, SUM(oi.quantity) AS units_sold, SUM(oi.quantity * oi.unit_price) AS revenue FROM order_items oi JOIN orders o ON o.id = oi.order_id JOIN books b ON b.id = oi.book_id JOIN authors a ON a.id = b.author_id WHERE o.order_date >= '2024-01-01' AND o.order_date < '2025-01-01' GROUP BY a.id), ranked AS (SELECT author, units_sold, revenue, DENSE_RANK() OVER (ORDER BY units_sold DESC) AS sales_rank FROM sales) SELECT sales_rank, author, units_sold, ROUND(revenue, 2) AS revenue FROM ranked WHERE sales_rank <= 3 ORDER BY sales_rank, author;",
    ],
  },
  {
    id: 'c9-price-tier-rankings',
    title: 'Price Tier Rankings',
    prompt: `The merchandising team wants every category's books split into three price tiers of (nearly) equal size, most expensive first. For **every** book, return:

- \`category\` — the category name
- \`title\`
- \`price\`
- \`price_rank\` — the book's price position within its category: most expensive = 1, equal prices share a rank, no rank numbers skipped
- \`tier\` — \`'Premium'\`, \`'Standard'\` or \`'Budget'\`: split each category's books into **three equal-sized groups** ordered by price from highest to lowest. When prices tie, the alphabetically earlier title goes into the higher tier. If a category doesn't divide evenly, the higher tiers get the extra books.

Sort by \`category\`, then \`price_rank\`, then \`title\`.`,
    dataset: 'bookstore',
    solution: `SELECT c.name AS category,
       b.title,
       b.price,
       DENSE_RANK() OVER (PARTITION BY b.category_id ORDER BY b.price DESC) AS price_rank,
       CASE NTILE(3) OVER (PARTITION BY b.category_id ORDER BY b.price DESC, b.title)
         WHEN 1 THEN 'Premium'
         WHEN 2 THEN 'Standard'
         ELSE 'Budget'
       END AS tier
FROM books b
JOIN categories c ON c.id = b.category_id
ORDER BY category, price_rank, b.title;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Two different window functions, each partitioned by category: one ranks prices, the other deals the books into 3 equal buckets.',
      'DENSE_RANK for `price_rank`; `NTILE(3)` for the tier, with `b.title` as a tie-breaker in its ORDER BY. Turn the bucket number into a label with CASE.',
      "SELECT c.name AS category, b.title, b.price, DENSE_RANK() OVER (PARTITION BY ___ ORDER BY ___) AS price_rank, CASE NTILE(3) OVER (PARTITION BY ___ ORDER BY b.price DESC, ___) WHEN 1 THEN 'Premium' WHEN 2 THEN 'Standard' ELSE 'Budget' END AS tier FROM books b JOIN categories c ON ___ ORDER BY ...;",
    ],
    explanation: `The two columns need two *different* windows. DENSE_RANK must not have a tie-breaker — tied prices should share a rank. NTILE must have one, because it deals rows into buckets by position and needs a deterministic order for tied rows.

That difference is the main lesson: NTILE splits by **count**, not by value. In Science Fiction, four books cost 14.99, and two of them land in Premium while the other two land in Standard. If the business rule were "equal prices always share a tier", you'd derive tiers from the price itself (for example from \`PERCENT_RANK()\` or fixed price bands) instead of NTILE.

Categories with 4 or 5 books don't divide evenly by 3; NTILE gives the extra rows to the first buckets (2-1-1, or 2-2-1).`,
    difficulty: 'medium',
    wrongAnswers: [
      "SELECT c.name AS category, b.title, b.price, RANK() OVER (PARTITION BY b.category_id ORDER BY b.price DESC) AS price_rank, CASE NTILE(3) OVER (PARTITION BY b.category_id ORDER BY b.price DESC, b.title) WHEN 1 THEN 'Premium' WHEN 2 THEN 'Standard' ELSE 'Budget' END AS tier FROM books b JOIN categories c ON c.id = b.category_id ORDER BY category, price_rank, b.title;",
      "SELECT c.name AS category, b.title, b.price, DENSE_RANK() OVER (PARTITION BY b.category_id ORDER BY b.price DESC) AS price_rank, CASE NTILE(3) OVER (ORDER BY b.price DESC, b.title) WHEN 1 THEN 'Premium' WHEN 2 THEN 'Standard' ELSE 'Budget' END AS tier FROM books b JOIN categories c ON c.id = b.category_id ORDER BY category, price_rank, b.title;",
      "SELECT c.name AS category, b.title, b.price, DENSE_RANK() OVER (PARTITION BY b.category_id ORDER BY b.price DESC) AS price_rank, CASE NTILE(3) OVER (PARTITION BY b.category_id ORDER BY b.price, b.title) WHEN 1 THEN 'Premium' WHEN 2 THEN 'Standard' ELSE 'Budget' END AS tier FROM books b JOIN categories c ON c.id = b.category_id ORDER BY category, price_rank, b.title;",
      "SELECT c.name AS category, b.title, b.price, DENSE_RANK() OVER (PARTITION BY b.category_id ORDER BY b.price DESC) AS price_rank, CASE DENSE_RANK() OVER (PARTITION BY b.category_id ORDER BY b.price DESC) WHEN 1 THEN 'Premium' WHEN 2 THEN 'Standard' ELSE 'Budget' END AS tier FROM books b JOIN categories c ON c.id = b.category_id ORDER BY category, price_rank, b.title;",
    ],
  },
  {
    id: 'c9-month-over-month',
    title: 'Month-over-Month Sales',
    prompt: `Build the 2024 month-over-month revenue report. Revenue is \`quantity * unit_price\` from **non-cancelled** orders. For each month of **2024**, return:

- \`month\` — formatted \`YYYY-MM\`
- \`revenue\` — that month's revenue, rounded to 2 decimals
- \`prev_revenue\` — the previous calendar month's revenue, rounded to 2 decimals. **January 2024 must be compared with December 2023**, so it is not NULL.
- \`pct_change\` — \`100 × (revenue − prev_revenue) ÷ prev_revenue\`, rounded to 1 decimal (negative for a drop)

Use unrounded revenue in the calculation. Sort by \`month\`.`,
    dataset: 'bookstore',
    solution: `${MONTHLY_ALL_CTE},
compared AS (
  SELECT month,
         revenue,
         LAG(revenue) OVER (ORDER BY month) AS prev_revenue
  FROM monthly
)
SELECT month,
       ROUND(revenue, 2) AS revenue,
       ROUND(prev_revenue, 2) AS prev_revenue,
       ROUND(100.0 * (revenue - prev_revenue) / prev_revenue, 1) AS pct_change
FROM compared
WHERE month LIKE '2024-%'
ORDER BY month;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'LAG gives the previous month. But if you filter to 2024 before LAG runs, January has no previous row. Compute first, filter afterwards.',
      'Build monthly revenue for all months, add `LAG(revenue) OVER (ORDER BY month)` in a second CTE, and only then keep the 2024 months.',
      `WITH monthly AS (SELECT strftime('%Y-%m', o.order_date) AS month, SUM(oi.quantity * oi.unit_price) AS revenue FROM ... WHERE o.status <> 'cancelled' GROUP BY month),
compared AS (SELECT month, revenue, LAG(___) OVER (ORDER BY ___) AS prev_revenue FROM monthly)
SELECT month, ROUND(revenue, 2), ROUND(prev_revenue, 2), ROUND(100.0 * (___) / ___, 1) FROM compared WHERE ___ ORDER BY month;`,
    ],
    explanation: `This challenge is about the logical order of evaluation. WHERE runs before window functions, so a query that filters to 2024 and calls LAG in the same SELECT never sees December 2023 — January 2024 gets a NULL comparison. Computing LAG over all months in a CTE and filtering in the outer query keeps the earlier month available.

The data has every month present, so "previous row" really is "previous calendar month". In data with gaps, build a calendar of months first and LEFT JOIN the revenue onto it, otherwise LAG silently compares with an older month. Here, December 2024 fell 81.8% after a strong November.`,
    difficulty: 'hard',
    wrongAnswers: [
      "WITH monthly AS (SELECT strftime('%Y-%m', o.order_date) AS month, SUM(oi.quantity * oi.unit_price) AS revenue FROM orders o JOIN order_items oi ON oi.order_id = o.id WHERE o.status <> 'cancelled' AND o.order_date >= '2024-01-01' GROUP BY month) SELECT month, ROUND(revenue, 2) AS revenue, ROUND(LAG(revenue) OVER (ORDER BY month), 2) AS prev_revenue, ROUND(100.0 * (revenue - LAG(revenue) OVER (ORDER BY month)) / LAG(revenue) OVER (ORDER BY month), 1) AS pct_change FROM monthly ORDER BY month;",
      `${MONTHLY_ALL_CTE}, compared AS (SELECT month, revenue, LEAD(revenue) OVER (ORDER BY month) AS prev_revenue FROM monthly) SELECT month, ROUND(revenue, 2) AS revenue, ROUND(prev_revenue, 2) AS prev_revenue, ROUND(100.0 * (revenue - prev_revenue) / prev_revenue, 1) AS pct_change FROM compared WHERE month LIKE '2024-%' ORDER BY month;`,
      `${MONTHLY_ALL_CTE}, compared AS (SELECT month, revenue, LAG(revenue) OVER (ORDER BY month) AS prev_revenue FROM monthly) SELECT month, ROUND(revenue, 2) AS revenue, ROUND(prev_revenue, 2) AS prev_revenue, ROUND(100.0 * (revenue - prev_revenue) / revenue, 1) AS pct_change FROM compared WHERE month LIKE '2024-%' ORDER BY month;`,
      "WITH monthly AS (SELECT strftime('%Y-%m', o.order_date) AS month, SUM(oi.quantity * oi.unit_price) AS revenue FROM orders o JOIN order_items oi ON oi.order_id = o.id GROUP BY month), compared AS (SELECT month, revenue, LAG(revenue) OVER (ORDER BY month) AS prev_revenue FROM monthly) SELECT month, ROUND(revenue, 2) AS revenue, ROUND(prev_revenue, 2) AS prev_revenue, ROUND(100.0 * (revenue - prev_revenue) / prev_revenue, 1) AS pct_change FROM compared WHERE month LIKE '2024-%' ORDER BY month;",
    ],
  },
  {
    id: 'c9-price-range-analysis',
    title: 'Price Range Analysis',
    prompt: `The pricing team wants to see where each book sits inside its category's price range. For **every** book, return:

- \`category\` — the category name
- \`title\`
- \`price\`
- \`cat_min\`, \`cat_max\` — the lowest and highest price in the book's category
- \`cat_avg\` — the category's average price, rounded to 2 decimals
- \`range_position\` — where the price sits between the category's cheapest (0) and most expensive (100) book: \`100 × (price − cat_min) ÷ (cat_max − cat_min)\`, rounded to 1 decimal

Sort by \`category\`, then \`price\` descending, then \`title\`.`,
    dataset: 'bookstore',
    solution: `SELECT c.name AS category,
       b.title,
       b.price,
       MIN(b.price) OVER cat AS cat_min,
       MAX(b.price) OVER cat AS cat_max,
       ROUND(AVG(b.price) OVER cat, 2) AS cat_avg,
       ROUND(100.0 * (b.price - MIN(b.price) OVER cat)
             / NULLIF(MAX(b.price) OVER cat - MIN(b.price) OVER cat, 0), 1) AS range_position
FROM books b
JOIN categories c ON c.id = b.category_id
WINDOW cat AS (PARTITION BY b.category_id)
ORDER BY category, b.price DESC, b.title;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Every figure is about the book\'s whole category, and every book must stay in the result: window functions partitioned by category, with no ORDER BY inside.',
      'MIN, MAX and AVG over `PARTITION BY b.category_id`. A named window (`WINDOW cat AS (...)`) saves typing it four times.',
      'SELECT c.name AS category, b.title, b.price, MIN(b.price) OVER cat AS cat_min, MAX(b.price) OVER cat AS cat_max, ROUND(AVG(b.price) OVER cat, 2) AS cat_avg, ROUND(100.0 * (___) / (___), 1) AS range_position FROM books b JOIN categories c ON ___ WINDOW cat AS (PARTITION BY ___) ORDER BY ...;',
    ],
    explanation: `All four window functions share one window — the whole category — so the WINDOW clause defines it once. There is no ORDER BY inside it on purpose: adding \`ORDER BY b.price DESC\` would switch on the running frame, and \`MIN\` would become "the cheapest price seen *so far*" (each book's own price) and \`AVG\` a running average.

\`NULLIF(cat_max − cat_min, 0)\` guards against a category where every book has the same price. SQLite returns NULL for division by zero anyway, but PostgreSQL and SQL Server raise an error, so the guard keeps the query portable. In this data, *Rust for the Curious* sits at 50% of the Programming range, and both 49.99 Databases books are at 100%.`,
    difficulty: 'medium',
    wrongAnswers: [
      'SELECT c.name AS category, b.title, b.price, MIN(b.price) OVER cat AS cat_min, MAX(b.price) OVER cat AS cat_max, ROUND(AVG(b.price) OVER cat, 2) AS cat_avg, ROUND(100.0 * (b.price - MIN(b.price) OVER cat) / NULLIF(MAX(b.price) OVER cat - MIN(b.price) OVER cat, 0), 1) AS range_position FROM books b JOIN categories c ON c.id = b.category_id WINDOW cat AS (PARTITION BY b.category_id ORDER BY b.price DESC) ORDER BY category, b.price DESC, b.title;',
      'SELECT c.name AS category, b.title, b.price, MIN(b.price) OVER () AS cat_min, MAX(b.price) OVER () AS cat_max, ROUND(AVG(b.price) OVER (), 2) AS cat_avg, ROUND(100.0 * (b.price - MIN(b.price) OVER ()) / (MAX(b.price) OVER () - MIN(b.price) OVER ()), 1) AS range_position FROM books b JOIN categories c ON c.id = b.category_id ORDER BY category, b.price DESC, b.title;',
      'SELECT c.name AS category, b.title, b.price, MIN(b.price) OVER cat AS cat_min, MAX(b.price) OVER cat AS cat_max, ROUND(AVG(b.price) OVER cat, 2) AS cat_avg, ROUND(100.0 * (b.price - MIN(b.price) OVER cat) / MAX(b.price) OVER cat, 1) AS range_position FROM books b JOIN categories c ON c.id = b.category_id WINDOW cat AS (PARTITION BY b.category_id) ORDER BY category, b.price DESC, b.title;',
    ],
  },
];
