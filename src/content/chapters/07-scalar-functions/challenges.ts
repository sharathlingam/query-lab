import type { Exercise } from '../../types';

export const challenges: Exercise[] = [
  {
    id: 'c7-customer-contact-list',
    title: 'Customer Contact List',
    prompt: `Marketing is building a contact sheet. For **every customer**, return three columns:

1. \`customer\`: the name written as last name, a comma, a space, then first name — for example \`Brown, Sara\`
2. \`contact\`: the best way to reach them — their email if they have one, otherwise their phone number, otherwise the text \`no contact\`
3. \`city\`: their city, or \`Unknown\` if it is missing

Sort by last name, then first name, then \`id\`.`,
    dataset: 'bookstore',
    solution: `SELECT
  last_name || ', ' || first_name       AS customer,
  COALESCE(email, phone, 'no contact')  AS contact,
  COALESCE(city, 'Unknown')             AS city
FROM customers
ORDER BY last_name, first_name, id;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Two of the three columns are "use this value, or a fallback if it is NULL" — that is exactly what COALESCE does.',
      "`COALESCE(email, phone, 'no contact')` returns the first argument that isn't NULL. Build the name with `||`.",
      "SELECT last_name || ___ || first_name AS customer, COALESCE(___) AS contact, COALESCE(city, ___) AS city FROM customers ORDER BY last_name, first_name, id;",
    ],
    explanation: `\`COALESCE\` reads its arguments left to right and returns the first non-NULL one, so the order of the arguments *is* the business rule: email beats phone, and phone beats the placeholder. Mateo Ivanova and Noah Smith have neither, so they get \`no contact\`.

Concatenating the name with \`||\` is safe here because \`first_name\` and \`last_name\` are both NOT NULL. If either could be missing, \`concat_ws(', ', last_name, first_name)\` would avoid a NULL result.`,
    difficulty: 'medium',
    wrongAnswers: [
      "SELECT last_name || ', ' || first_name AS customer, COALESCE(phone, email, 'no contact') AS contact, COALESCE(city, 'Unknown') AS city FROM customers ORDER BY last_name, first_name, id;",
      "SELECT last_name || ', ' || first_name AS customer, IFNULL(email, 'no contact') AS contact, COALESCE(city, 'Unknown') AS city FROM customers ORDER BY last_name, first_name, id;",
      "SELECT last_name || ' ' || first_name AS customer, COALESCE(email, phone, 'no contact') AS contact, COALESCE(city, 'Unknown') AS city FROM customers ORDER BY last_name, first_name, id;",
      "SELECT last_name || ', ' || first_name AS customer, COALESCE(email, phone, 'no contact') AS contact, city FROM customers ORDER BY last_name, first_name, id;",
    ],
  },
  {
    id: 'c7-membership-duration',
    title: 'Membership Duration',
    prompt: `Treat **2025-01-01** as today. For every customer, return:

1. \`id\`
2. \`customer\`: \`first_name\`, a space, \`last_name\`
3. \`days_member\`: the number of whole days from \`joined_at\` to 2025-01-01
4. \`years_member\`: completed years of membership, defined as \`days_member\` divided by 365 and rounded **down** to a whole number

Sort by \`days_member\` (longest membership first), then by \`id\`.`,
    dataset: 'bookstore',
    solution: `SELECT
  id,
  first_name || ' ' || last_name                                          AS customer,
  CAST(julianday('2025-01-01') - julianday(joined_at) AS INTEGER)         AS days_member,
  CAST(julianday('2025-01-01') - julianday(joined_at) AS INTEGER) / 365   AS years_member
FROM customers
ORDER BY days_member DESC, id;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'The gap between two dates in days is the difference of their `julianday()` values.',
      "`CAST(julianday('2025-01-01') - julianday(joined_at) AS INTEGER)` gives whole days. Integer division by 365 then rounds down for free.",
      "SELECT id, first_name || ' ' || last_name AS customer, CAST(julianday(___) - julianday(___) AS INTEGER) AS days_member, ___ / 365 AS years_member FROM customers ORDER BY days_member DESC, id;",
    ],
    explanation: `Once \`days_member\` is an integer, dividing it by the integer 365 is integer division, which drops the remainder — exactly "rounded down". \`CAST((julianday(...) - julianday(joined_at)) / 365 AS INTEGER)\` works too.

A tempting shortcut is subtracting the years (\`strftime('%Y', '2025-01-01') - strftime('%Y', joined_at)\`), but that says someone who joined on 2024-09-16 has been a member for a year after only 107 days. Using a fixed date instead of \`'now'\` also keeps the report reproducible.`,
    difficulty: 'medium',
    wrongAnswers: [
      "SELECT id, first_name || ' ' || last_name AS customer, CAST(julianday('2024-12-31') - julianday(joined_at) AS INTEGER) AS days_member, CAST(julianday('2024-12-31') - julianday(joined_at) AS INTEGER) / 365 AS years_member FROM customers ORDER BY days_member DESC, id;",
      "SELECT id, first_name || ' ' || last_name AS customer, CAST(julianday('2025-01-01') - julianday(joined_at) AS INTEGER) AS days_member, strftime('%Y', '2025-01-01') - strftime('%Y', joined_at) AS years_member FROM customers ORDER BY days_member DESC, id;",
      "SELECT id, first_name || ' ' || last_name AS customer, CAST(julianday('2025-01-01') - julianday(joined_at) AS INTEGER) AS days_member, (julianday('2025-01-01') - julianday(joined_at)) / 365 AS years_member FROM customers ORDER BY days_member DESC, id;",
      "SELECT id, first_name || ' ' || last_name AS customer, CAST(julianday('now') - julianday(joined_at) AS INTEGER) AS days_member, CAST(julianday('now') - julianday(joined_at) AS INTEGER) / 365 AS years_member FROM customers ORDER BY days_member DESC, id;",
    ],
  },
  {
    id: 'c7-book-performance',
    title: 'Book Performance',
    prompt: `Classify **every book** by the number of copies sold, counting only order lines whose order was **not cancelled**:

- \`Bestseller\`: 20 or more copies
- \`Steady\`: 5 to 19 copies
- \`Slow\`: 1 to 4 copies
- \`Unsold\`: 0 copies (including books that were never ordered)

Return \`title\`, \`units_sold\` (show \`0\`, not NULL, for books with no sales) and \`performance\`. Sort by \`units_sold\` (highest first), then by \`title\`.`,
    dataset: 'bookstore',
    solution: `SELECT
  b.title,
  COALESCE(SUM(CASE WHEN o.status <> 'cancelled' THEN oi.quantity END), 0) AS units_sold,
  CASE
    WHEN COALESCE(SUM(CASE WHEN o.status <> 'cancelled' THEN oi.quantity END), 0) >= 20 THEN 'Bestseller'
    WHEN COALESCE(SUM(CASE WHEN o.status <> 'cancelled' THEN oi.quantity END), 0) >= 5  THEN 'Steady'
    WHEN COALESCE(SUM(CASE WHEN o.status <> 'cancelled' THEN oi.quantity END), 0) >= 1  THEN 'Slow'
    ELSE 'Unsold'
  END AS performance
FROM books AS b
LEFT JOIN order_items AS oi ON oi.book_id = b.id
LEFT JOIN orders AS o ON o.id = oi.order_id
GROUP BY b.id
ORDER BY units_sold DESC, b.title;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Every book must appear, so start from `books` and LEFT JOIN the sales. A WHERE filter on the order status would throw away the books with no orders.',
      "Put the status test inside the aggregate instead: `SUM(CASE WHEN o.status <> 'cancelled' THEN oi.quantity END)`, wrapped in `COALESCE(..., 0)`. Then label that number with a searched CASE, highest threshold first.",
      "SELECT b.title, COALESCE(SUM(CASE WHEN ___ THEN oi.quantity END), 0) AS units_sold, CASE WHEN ___ >= 20 THEN 'Bestseller' WHEN ___ >= 5 THEN 'Steady' WHEN ___ >= 1 THEN 'Slow' ELSE 'Unsold' END AS performance FROM books AS b LEFT JOIN order_items AS oi ON ___ LEFT JOIN orders AS o ON ___ GROUP BY b.id ORDER BY units_sold DESC, b.title;",
    ],
    explanation: `Three ideas from this chapter meet here. CASE *inside* SUM counts only lines from orders that weren't cancelled, without a WHERE clause that would drop never-ordered books (their \`o.status\` is NULL, and \`NULL <> 'cancelled'\` isn't true). COALESCE turns the NULL sum of an unsold book into 0. And the labelling CASE checks the highest threshold first, so each later WHEN only needs a lower bound.

Repeating the sum four times is clumsy. SQLite won't let you reuse the \`units_sold\` alias inside the same SELECT list, but in the next chapter you'll compute it once in a CTE and label it in a second step. \`SUM(oi.quantity) FILTER (WHERE o.status <> 'cancelled')\` is an equivalent way to write the inner sum.`,
    difficulty: 'hard',
    wrongAnswers: [
      "SELECT b.title, COALESCE(SUM(oi.quantity), 0) AS units_sold, CASE WHEN COALESCE(SUM(oi.quantity), 0) >= 20 THEN 'Bestseller' WHEN COALESCE(SUM(oi.quantity), 0) >= 5 THEN 'Steady' WHEN COALESCE(SUM(oi.quantity), 0) >= 1 THEN 'Slow' ELSE 'Unsold' END AS performance FROM books AS b LEFT JOIN order_items AS oi ON oi.book_id = b.id LEFT JOIN orders AS o ON o.id = oi.order_id GROUP BY b.id ORDER BY units_sold DESC, b.title;",
      "SELECT b.title, COALESCE(SUM(oi.quantity), 0) AS units_sold, CASE WHEN COALESCE(SUM(oi.quantity), 0) >= 20 THEN 'Bestseller' WHEN COALESCE(SUM(oi.quantity), 0) >= 5 THEN 'Steady' WHEN COALESCE(SUM(oi.quantity), 0) >= 1 THEN 'Slow' ELSE 'Unsold' END AS performance FROM books AS b LEFT JOIN order_items AS oi ON oi.book_id = b.id LEFT JOIN orders AS o ON o.id = oi.order_id WHERE o.status <> 'cancelled' GROUP BY b.id ORDER BY units_sold DESC, b.title;",
      "SELECT b.title, COALESCE(SUM(CASE WHEN o.status <> 'cancelled' THEN oi.quantity END), 0) AS units_sold, CASE WHEN COALESCE(SUM(CASE WHEN o.status <> 'cancelled' THEN oi.quantity END), 0) >= 5 THEN 'Steady' WHEN COALESCE(SUM(CASE WHEN o.status <> 'cancelled' THEN oi.quantity END), 0) >= 20 THEN 'Bestseller' WHEN COALESCE(SUM(CASE WHEN o.status <> 'cancelled' THEN oi.quantity END), 0) >= 1 THEN 'Slow' ELSE 'Unsold' END AS performance FROM books AS b LEFT JOIN order_items AS oi ON oi.book_id = b.id LEFT JOIN orders AS o ON o.id = oi.order_id GROUP BY b.id ORDER BY units_sold DESC, b.title;",
      "SELECT b.title, SUM(CASE WHEN o.status <> 'cancelled' THEN oi.quantity END) AS units_sold, CASE WHEN SUM(CASE WHEN o.status <> 'cancelled' THEN oi.quantity END) >= 20 THEN 'Bestseller' WHEN SUM(CASE WHEN o.status <> 'cancelled' THEN oi.quantity END) >= 5 THEN 'Steady' WHEN SUM(CASE WHEN o.status <> 'cancelled' THEN oi.quantity END) >= 1 THEN 'Slow' ELSE 'Unsold' END AS performance FROM books AS b LEFT JOIN order_items AS oi ON oi.book_id = b.id LEFT JOIN orders AS o ON o.id = oi.order_id GROUP BY b.id ORDER BY units_sold DESC, b.title;",
    ],
  },
  {
    id: 'c7-book-categories',
    title: 'Book Categories',
    prompt: `Print a shelf sign for every category that has **at least one book**. Return three columns:

1. \`shelf_code\`: the first three letters of the category name in uppercase, a hyphen, then the category \`id\` padded to two digits with a leading zero — for example \`MYS-05\` for Mystery (id 5) and \`WEB-15\` for Web Development (id 15)
2. \`sign\`: the category name in uppercase, then the number of books and the lowest price with exactly two decimals, in this exact format: \`MYSTERY (6 titles, from $12.99)\`
3. \`band\`: based on the category's **average** book price — \`Budget\` under 15, \`Mid-range\` from 15 up to (but not including) 30, \`Premium\` 30 or more

Sort by \`shelf_code\`.`,
    dataset: 'bookstore',
    solution: `SELECT
  upper(substr(c.name, 1, 3)) || '-' || printf('%02d', c.id)                    AS shelf_code,
  printf('%s (%d titles, from $%.2f)', upper(c.name), COUNT(*), MIN(b.price))   AS sign,
  CASE
    WHEN AVG(b.price) < 15 THEN 'Budget'
    WHEN AVG(b.price) < 30 THEN 'Mid-range'
    ELSE 'Premium'
  END                                                                            AS band
FROM categories AS c
JOIN books AS b ON b.category_id = c.id
GROUP BY c.id
ORDER BY shelf_code;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Join categories to books (an inner join drops categories with no books) and group by category. Every column is then built from the category name, its id and aggregates of its books.',
      "`printf('%02d', c.id)` pads the id to two digits; `printf('%.2f', MIN(b.price))` always shows two decimals. A searched CASE on `AVG(b.price)` gives the band.",
      "SELECT upper(substr(c.name, 1, ___)) || '-' || printf(___, c.id) AS shelf_code, printf('%s (%d titles, from $%.2f)', ___, COUNT(*), ___) AS sign, CASE WHEN AVG(b.price) < 15 THEN 'Budget' WHEN ___ THEN 'Mid-range' ELSE 'Premium' END AS band FROM categories AS c JOIN books AS b ON b.category_id = c.id GROUP BY c.id ORDER BY shelf_code;",
    ],
    explanation: `\`printf()\` earns its keep here: \`%02d\` zero-pads the id (\`5\` → \`05\`), and \`%.2f\` guarantees two decimals. Concatenating the raw id would give \`MYS-5\`, which also sorts in the wrong place.

The INNER JOIN quietly excludes the four categories with no books of their own: Poetry, plus the top-level Fiction, Non-Fiction and Technology (their books sit in subcategories). With a LEFT JOIN you'd get signs claiming each of them has 1 title, because \`COUNT(*)\` counts the single row of NULLs that the outer join produces (\`COUNT(b.id)\` would correctly say 0).

Notice that two categories share the prefix \`SCI\` (Science and Science Fiction); the id suffix is what keeps the codes unique.`,
    difficulty: 'hard',
    wrongAnswers: [
      "SELECT upper(substr(c.name, 1, 3)) || '-' || c.id AS shelf_code, printf('%s (%d titles, from $%.2f)', upper(c.name), COUNT(*), MIN(b.price)) AS sign, CASE WHEN AVG(b.price) < 15 THEN 'Budget' WHEN AVG(b.price) < 30 THEN 'Mid-range' ELSE 'Premium' END AS band FROM categories AS c JOIN books AS b ON b.category_id = c.id GROUP BY c.id ORDER BY shelf_code;",
      "SELECT upper(substr(c.name, 1, 3)) || '-' || printf('%02d', c.id) AS shelf_code, printf('%s (%d titles, from $%.2f)', upper(c.name), COUNT(*), MAX(b.price)) AS sign, CASE WHEN AVG(b.price) < 15 THEN 'Budget' WHEN AVG(b.price) < 30 THEN 'Mid-range' ELSE 'Premium' END AS band FROM categories AS c JOIN books AS b ON b.category_id = c.id GROUP BY c.id ORDER BY shelf_code;",
      "SELECT upper(substr(c.name, 1, 3)) || '-' || printf('%02d', c.id) AS shelf_code, printf('%s (%d titles, from $%.2f)', upper(c.name), COUNT(*), MIN(b.price)) AS sign, CASE WHEN AVG(b.price) < 15 THEN 'Budget' WHEN AVG(b.price) < 30 THEN 'Mid-range' ELSE 'Premium' END AS band FROM categories AS c LEFT JOIN books AS b ON b.category_id = c.id GROUP BY c.id ORDER BY shelf_code;",
      "SELECT upper(substr(c.name, 1, 3)) || '-' || printf('%02d', c.id) AS shelf_code, printf('%s (%d titles, from $%.2f)', upper(c.name), COUNT(*), MIN(b.price)) AS sign, CASE WHEN AVG(b.price) < 30 THEN 'Mid-range' WHEN AVG(b.price) < 15 THEN 'Budget' ELSE 'Premium' END AS band FROM categories AS c JOIN books AS b ON b.category_id = c.id GROUP BY c.id ORDER BY shelf_code;",
    ],
  },
  {
    id: 'c7-monthly-sales',
    title: 'Monthly Sales Analysis',
    prompt: `Build a month-by-month sales summary covering all the data. **Exclude cancelled orders.** For every month that has sales, return:

1. \`month\` in \`YYYY-MM\` form (e.g. \`2024-03\`)
2. \`orders\`: the number of distinct orders
3. \`revenue\`: the total of \`quantity * unit_price\`, rounded to 2 decimals
4. \`avg_order_value\`: the **unrounded** revenue divided by the number of orders, then rounded to 2 decimals

Sort by \`month\`.`,
    dataset: 'bookstore',
    solution: `SELECT
  strftime('%Y-%m', o.order_date)                                    AS month,
  COUNT(DISTINCT o.id)                                               AS orders,
  round(SUM(oi.quantity * oi.unit_price), 2)                         AS revenue,
  round(SUM(oi.quantity * oi.unit_price) / COUNT(DISTINCT o.id), 2)  AS avg_order_value
FROM orders AS o
JOIN order_items AS oi ON oi.order_id = o.id
WHERE o.status <> 'cancelled'
GROUP BY month
ORDER BY month;`,
    check: { kind: 'result', ordered: true },
    hints: [
      "Join orders to their items, drop cancelled orders, and group by a month key built from `order_date`.",
      "`strftime('%Y-%m', o.order_date)` keeps the year in the key. After the join there is one row per order *line*, so count orders with `COUNT(DISTINCT o.id)`.",
      "SELECT strftime('%Y-%m', o.order_date) AS month, COUNT(DISTINCT ___) AS orders, round(SUM(___), 2) AS revenue, round(SUM(___) / COUNT(DISTINCT ___), 2) AS avg_order_value FROM orders AS o JOIN order_items AS oi ON oi.order_id = o.id WHERE ___ GROUP BY month ORDER BY month;",
    ],
    explanation: `Three traps are built into this report:

- **Grouping by \`%m\` alone** would merge January 2023 with January 2024. \`%Y-%m\` keeps 24 separate months.
- **Counting rows** after the join counts order *lines*, not orders. \`COUNT(DISTINCT o.id)\` counts each order once.
- **\`AVG(quantity * unit_price)\`** is the average *line*, not the average *order*. Average order value is total revenue divided by the number of orders.

Rounding the revenue first and then dividing can be a cent off: April 2024 gives 36.68 from the unrounded revenue but 36.69 from the rounded one. Calculate with full precision and round only what you display.`,
    difficulty: 'hard',
    wrongAnswers: [
      "SELECT strftime('%Y-%m', o.order_date) AS month, COUNT(DISTINCT o.id) AS orders, round(SUM(oi.quantity * oi.unit_price), 2) AS revenue, round(SUM(oi.quantity * oi.unit_price) / COUNT(DISTINCT o.id), 2) AS avg_order_value FROM orders AS o JOIN order_items AS oi ON oi.order_id = o.id GROUP BY month ORDER BY month;",
      "SELECT strftime('%Y-%m', o.order_date) AS month, COUNT(*) AS orders, round(SUM(oi.quantity * oi.unit_price), 2) AS revenue, round(SUM(oi.quantity * oi.unit_price) / COUNT(*), 2) AS avg_order_value FROM orders AS o JOIN order_items AS oi ON oi.order_id = o.id WHERE o.status <> 'cancelled' GROUP BY month ORDER BY month;",
      "SELECT strftime('%Y-%m', o.order_date) AS month, COUNT(DISTINCT o.id) AS orders, round(SUM(oi.quantity * oi.unit_price), 2) AS revenue, round(AVG(oi.quantity * oi.unit_price), 2) AS avg_order_value FROM orders AS o JOIN order_items AS oi ON oi.order_id = o.id WHERE o.status <> 'cancelled' GROUP BY month ORDER BY month;",
      "SELECT strftime('%m', o.order_date) AS month, COUNT(DISTINCT o.id) AS orders, round(SUM(oi.quantity * oi.unit_price), 2) AS revenue, round(SUM(oi.quantity * oi.unit_price) / COUNT(DISTINCT o.id), 2) AS avg_order_value FROM orders AS o JOIN order_items AS oi ON oi.order_id = o.id WHERE o.status <> 'cancelled' GROUP BY month ORDER BY month;",
    ],
  },
];
