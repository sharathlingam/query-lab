import type { Exercise } from '../../types';

export const exercises: Exercise[] = [
  {
    id: 'c6-catalogue-size',
    title: 'How big is Byte & Quill?',
    prompt: `Summarise the catalogue of the publisher **Byte & Quill** (\`publisher_id\` 3) in one row with three columns:

1. the number of books
2. the total number of copies in stock
3. the price of its most expensive book`,
    dataset: 'bookstore',
    solution: `SELECT count(*), sum(stock), max(price)
FROM books
WHERE publisher_id = 3;`,
    check: { kind: 'result' },
    hints: [
      'Filter the rows to one publisher first, then summarise what\'s left.',
      'WHERE `publisher_id = 3`, and three aggregates in SELECT: one counts rows, one totals `stock`, one finds the highest `price`.',
      'SELECT count(*), ___(stock), ___(price) FROM books WHERE publisher_id = 3;',
    ],
    explanation: `WHERE runs before the aggregates, so \`count\`, \`sum\` and \`max\` only see Byte & Quill's 11 books. Without the WHERE you'd summarise all 60 books.

\`sum(stock)\` adds up the copies; \`max(stock)\` would give the single largest stock level, a very different number. Read each aggregate's name as a question: "how many?", "how much in total?", "what's the biggest?".`,
    difficulty: 'easy',
    wrongAnswers: [
      'SELECT count(*), sum(stock), max(price) FROM books;',
      'SELECT count(*), max(stock), max(price) FROM books WHERE publisher_id = 3;',
      'SELECT count(*), sum(stock), max(price) FROM books WHERE author_id = 3;',
    ],
  },
  {
    id: 'c6-programming-prices',
    title: 'Programming price range',
    prompt: `For books in the **Programming** category (\`category_id\` 12), return one row with:

1. the cheapest price
2. the most expensive price
3. the average price, rounded to 2 decimal places with \`ROUND(x, 2)\``,
    dataset: 'bookstore',
    solution: `SELECT min(price), max(price), round(avg(price), 2)
FROM books
WHERE category_id = 12;`,
    check: { kind: 'result' },
    hints: [
      'Three aggregates over the same filtered set of rows.',
      'Filter with WHERE on `category_id`, then use `min`, `max` and `avg`. Wrap the average in `round(..., 2)`.',
      'SELECT min(price), max(price), round(___(price), 2) FROM books WHERE ___;',
    ],
    explanation: `The average of the six Programming prices is 44.15666..., so \`round(avg(price), 2)\` gives 44.16. The scalar \`round()\` runs on the single value the aggregate produced.

Without rounding the long decimal doesn't match, and \`round(avg(price))\` with no second argument rounds to a whole number (44). Always say how many decimals you want.`,
    difficulty: 'easy',
    wrongAnswers: [
      'SELECT min(price), max(price), avg(price) FROM books WHERE category_id = 12;',
      'SELECT min(price), max(price), round(avg(price), 2) FROM books;',
      'SELECT min(price), max(price), round(avg(price)) FROM books WHERE category_id = 12;',
    ],
  },
  {
    id: 'c6-catalogue-completeness',
    title: 'How complete is the catalogue?',
    prompt: `Build a one-row data-quality report on \`books\` with three columns:

1. the total number of books
2. how many books have a **known** page count (\`pages\` is not NULL)
3. how many **different** publishers appear (self-published books, with a NULL \`publisher_id\`, don't count as a publisher)`,
    dataset: 'bookstore',
    solution: `SELECT count(*), count(pages), count(DISTINCT publisher_id)
FROM books;`,
    check: { kind: 'result' },
    hints: [
      'Each column is a different form of `count`.',
      '`count(*)` counts rows, `count(col)` skips NULLs, and `count(DISTINCT col)` counts different non-NULL values.',
      'SELECT count(*), count(___), count(DISTINCT ___) FROM books;',
    ],
    explanation: `60 books, 55 with a page count, 8 publishers. No WHERE clause is needed, because each \`count\` form ignores what it should: \`count(pages)\` skips the five NULLs, and \`count(DISTINCT publisher_id)\` both skips NULLs and collapses repeats.

\`count(publisher_id)\` would give 57: the number of books *with* a publisher, not the number of publishers.`,
    difficulty: 'easy',
    wrongAnswers: [
      'SELECT count(*), count(pages), count(publisher_id) FROM books;',
      'SELECT count(*), count(*), count(DISTINCT publisher_id) FROM books;',
      'SELECT count(*), count(*) - count(pages), count(DISTINCT publisher_id) FROM books;',
    ],
  },
  {
    id: 'c6-revenue-2024',
    title: '2024 in one row',
    prompt: `Summarise 2024 sales (orders dated 2024-01-01 to 2024-12-31), **excluding cancelled orders**, in one row:

1. the number of orders
2. the number of units (copies) sold
3. revenue, \`ROUND(SUM(quantity * unit_price), 2)\``,
    dataset: 'bookstore',
    solution: `SELECT count(DISTINCT o.id),
       sum(oi.quantity),
       round(sum(oi.quantity * oi.unit_price), 2)
FROM orders o
JOIN order_items oi ON oi.order_id = o.id
WHERE o.status <> 'cancelled'
  AND o.order_date BETWEEN '2024-01-01' AND '2024-12-31';`,
    check: { kind: 'result' },
    hints: [
      'Quantities and prices live on `order_items`; dates and statuses on `orders`. Join them and filter in WHERE.',
      'After the join, each row is one order **line**. Counting orders therefore needs `count(DISTINCT o.id)`.',
      `SELECT count(DISTINCT ___), sum(oi.quantity), round(sum(oi.quantity * oi.unit_price), 2)
FROM orders o JOIN order_items oi ON oi.order_id = o.id
WHERE o.status <> 'cancelled' AND o.order_date BETWEEN ___ AND ___;`,
    ],
    explanation: `The join fans out to one row per order line: 174 lines from 105 orders. \`sum(oi.quantity)\` is correct on those rows (each line's quantity appears once), but \`count(*)\` would count lines, not orders.

Revenue uses \`unit_price\`, the price actually charged. \`books.price\` is today's list price; some 2024 lines were sold at a discount, so using it overstates revenue by about 78.`,
    difficulty: 'medium',
    wrongAnswers: [
      "SELECT count(*), sum(oi.quantity), round(sum(oi.quantity * oi.unit_price), 2) FROM orders o JOIN order_items oi ON oi.order_id = o.id WHERE o.status <> 'cancelled' AND o.order_date BETWEEN '2024-01-01' AND '2024-12-31';",
      "SELECT count(DISTINCT o.id), sum(oi.quantity), round(sum(oi.quantity * oi.unit_price), 2) FROM orders o JOIN order_items oi ON oi.order_id = o.id WHERE o.order_date BETWEEN '2024-01-01' AND '2024-12-31';",
      "SELECT count(DISTINCT o.id), sum(oi.quantity), round(sum(oi.quantity * b.price), 2) FROM orders o JOIN order_items oi ON oi.order_id = o.id JOIN books b ON b.id = oi.book_id WHERE o.status <> 'cancelled' AND o.order_date BETWEEN '2024-01-01' AND '2024-12-31';",
    ],
  },
  {
    id: 'c6-monthly-orders-2024',
    title: 'Orders per month',
    prompt: `How many orders (of any status) were placed in each month of **2024**? Return the month as text in the form \`YYYY-MM\` (for example \`2024-01\`) and the number of orders. Sort by month.`,
    dataset: 'bookstore',
    solution: `SELECT strftime('%Y-%m', order_date) AS month, count(*) AS orders
FROM orders
WHERE order_date BETWEEN '2024-01-01' AND '2024-12-31'
GROUP BY month
ORDER BY month;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Group by an expression that turns each date into its month.',
      "`strftime('%Y-%m', order_date)` gives `'2024-03'`. Filter to 2024 in WHERE, group by that expression, and count the rows of each group.",
      `SELECT strftime('%Y-%m', order_date) AS month, count(*)
FROM orders
WHERE ___
GROUP BY ___
ORDER BY month;`,
    ],
    explanation: `Every order in the same month produces the same \`'YYYY-MM'\` string, so grouping by it creates one bucket per month. Filtering in WHERE keeps 2023 out before any grouping happens.

\`strftime('%m', ...)\` alone gives \`'01'\`, \`'02'\`...: fine for one year, but it would merge January 2023 with January 2024 if you forgot the year filter. Including the year in the label is the safer habit.`,
    difficulty: 'easy',
    wrongAnswers: [
      "SELECT strftime('%m', order_date) AS month, count(*) FROM orders WHERE order_date BETWEEN '2024-01-01' AND '2024-12-31' GROUP BY month ORDER BY month;",
      "SELECT strftime('%Y-%m', order_date) AS month, count(*) FROM orders GROUP BY month ORDER BY month;",
      "SELECT strftime('%Y-%m', order_date) AS month, count(*) FROM orders WHERE order_date BETWEEN '2024-01-01' AND '2024-12-31' ORDER BY month;",
    ],
  },
  {
    id: 'c6-city-headcount',
    title: 'Customers per city',
    prompt: `How many customers live in each city? Customers whose city is unknown (\`NULL\`) should be counted together as **one** group.

Columns: \`city\`, number of customers. Sort by the number of customers, highest first, then by city.`,
    dataset: 'bookstore',
    solution: `SELECT city, count(*) AS customers
FROM customers
GROUP BY city
ORDER BY customers DESC, city;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'One output row per city: that\'s GROUP BY. GROUP BY already puts all NULLs into one group.',
      'Count rows with `count(*)`. Be careful: `count(city)` skips NULLs, so it would report 0 for the unknown-city group.',
      'SELECT city, count(___) AS customers FROM customers GROUP BY ___ ORDER BY customers DESC, city;',
    ],
    explanation: `GROUP BY treats NULLs as one group, so the three customers with no city share a row (it sorts before Munich, its tie, because NULL comes first in ascending order).

The trap is counting the grouping column: \`count(city)\` counts non-NULL cities, which inside the NULL group is zero. Use \`count(*)\` to count rows (customers), whatever their values.`,
    difficulty: 'easy',
    wrongAnswers: [
      'SELECT city, count(city) AS customers FROM customers GROUP BY city ORDER BY customers DESC, city;',
      'SELECT city, count(*) AS customers FROM customers WHERE city IS NOT NULL GROUP BY city ORDER BY customers DESC, city;',
      'SELECT country, count(*) AS customers FROM customers GROUP BY country ORDER BY customers DESC, country;',
    ],
  },
  {
    id: 'c6-repeat-customers',
    title: 'Our most loyal customers',
    prompt: `Find the customers who have placed **at least 10 orders that were not cancelled**.

Columns: customer \`id\`, \`first_name\`, \`last_name\`, number of non-cancelled orders. Sort by that number, highest first, then by id.`,
    dataset: 'bookstore',
    solution: `SELECT c.id, c.first_name, c.last_name, count(*) AS orders
FROM customers c
JOIN orders o ON o.customer_id = c.id
WHERE o.status <> 'cancelled'
GROUP BY c.id, c.first_name, c.last_name
HAVING count(*) >= 10
ORDER BY orders DESC, c.id;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Two filters: one on individual orders (not cancelled), one on each customer\'s total (at least 10).',
      'The status test is a row filter, so it goes in WHERE. The count test needs the aggregate, so it goes in HAVING.',
      `SELECT c.id, c.first_name, c.last_name, count(*) AS orders
FROM customers c JOIN orders o ON o.customer_id = c.id
WHERE ___
GROUP BY c.id, c.first_name, c.last_name
HAVING ___
ORDER BY orders DESC, c.id;`,
    ],
    explanation: `WHERE removes cancelled orders before grouping, so each customer's \`count(*)\` only counts real orders; HAVING then keeps customers whose count reaches 10. Skip the WHERE and Ethan Patel slips in: 10 orders in total, but one was cancelled.

Writing \`WHERE count(*) >= 10\` is an error: when WHERE runs, rows haven't been grouped and no counts exist yet.`,
    difficulty: 'medium',
    wrongAnswers: [
      'SELECT c.id, c.first_name, c.last_name, count(*) AS orders FROM customers c JOIN orders o ON o.customer_id = c.id GROUP BY c.id, c.first_name, c.last_name HAVING count(*) >= 10 ORDER BY orders DESC, c.id;',
      "SELECT c.id, c.first_name, c.last_name, count(*) AS orders FROM customers c JOIN orders o ON o.customer_id = c.id WHERE o.status <> 'cancelled' AND count(*) >= 10 GROUP BY c.id, c.first_name, c.last_name ORDER BY orders DESC, c.id;",
      "SELECT c.id, c.first_name, c.last_name, count(*) AS orders FROM customers c JOIN orders o ON o.customer_id = c.id WHERE o.status <> 'cancelled' GROUP BY c.id, c.first_name, c.last_name HAVING count(*) >= 12 ORDER BY orders DESC, c.id;",
    ],
  },
  {
    id: 'c6-cancellation-rate',
    title: 'Cancellation rate by country',
    prompt: `For each customer **country**, show:

1. \`country\`
2. the total number of orders placed by customers from that country
3. how many of those orders were cancelled
4. the cancellation rate as a percentage, \`ROUND(..., 1)\` (for example \`15.4\`)

Sort by the cancellation rate, highest first, then by country.`,
    dataset: 'bookstore',
    solution: `SELECT cu.country,
       count(*) AS orders,
       count(*) FILTER (WHERE o.status = 'cancelled') AS cancelled,
       round(100.0 * count(*) FILTER (WHERE o.status = 'cancelled') / count(*), 1) AS cancel_pct
FROM orders o
JOIN customers cu ON cu.id = o.customer_id
GROUP BY cu.country
ORDER BY cancel_pct DESC, cu.country;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'One row per country, with two counts over different subsets of each group\'s orders: all of them, and only the cancelled ones.',
      "`count(*) FILTER (WHERE o.status = 'cancelled')` counts only cancelled orders. For the percentage, start the expression with `100.0` so SQLite doesn't do integer division.",
      `SELECT cu.country, count(*), count(*) FILTER (WHERE ___),
       round(100.0 * ___ / count(*), 1) AS cancel_pct
FROM orders o JOIN customers cu ON cu.id = o.customer_id
GROUP BY cu.country
ORDER BY cancel_pct DESC, cu.country;`,
    ],
    explanation: `FILTER lets two counts in the same row look at different rows of the group, something WHERE can't do, since it would remove the non-cancelled orders from *both* counts.

\`100.0 * cancelled / orders\` keeps the arithmetic in real numbers: for the USA that's 1400.0 / 91 = 15.38..., rounded to 15.4. Written as \`100 * cancelled / orders\`, both sides are integers and you get 15; as \`cancelled / orders * 100\`, the division happens first and every rate becomes 0.`,
    difficulty: 'medium',
    wrongAnswers: [
      "SELECT cu.country, count(*), count(*) FILTER (WHERE o.status = 'cancelled'), round(100 * count(*) FILTER (WHERE o.status = 'cancelled') / count(*), 1) AS cancel_pct FROM orders o JOIN customers cu ON cu.id = o.customer_id GROUP BY cu.country ORDER BY cancel_pct DESC, cu.country;",
      "SELECT cu.country, count(*), count(o.status = 'cancelled'), round(100.0 * count(o.status = 'cancelled') / count(*), 1) AS cancel_pct FROM orders o JOIN customers cu ON cu.id = o.customer_id GROUP BY cu.country ORDER BY cancel_pct DESC, cu.country;",
      "SELECT cu.country, count(*), count(*) FILTER (WHERE o.status = 'cancelled'), round(count(*) FILTER (WHERE o.status = 'cancelled') / count(*) * 100.0, 1) AS cancel_pct FROM orders o JOIN customers cu ON cu.id = o.customer_id GROUP BY cu.country ORDER BY cancel_pct DESC, cu.country;",
    ],
  },
];
