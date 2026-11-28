import type { Exercise } from '../../types';

export const challenges: Exercise[] = [
  {
    id: 'c6-book-sales-summary',
    title: 'Book Sales Summary',
    prompt: `The author of *Statistics for Skeptics* wants a one-line summary of how the book has sold. Count only orders that were **not cancelled**. Return one row with these columns, in order:

1. the number of orders that included the book
2. the number of **different** customers who bought it
3. the number of copies sold
4. revenue, \`ROUND(SUM(quantity * unit_price), 2)\`
5. the date of the first sale
6. the date of the most recent sale

Find the book by its title.`,
    dataset: 'bookstore',
    solution: `SELECT count(DISTINCT o.id),
       count(DISTINCT o.customer_id),
       sum(oi.quantity),
       round(sum(oi.quantity * oi.unit_price), 2),
       min(o.order_date),
       max(o.order_date)
FROM books b
JOIN order_items oi ON oi.book_id = b.id
JOIN orders o       ON o.id = oi.order_id
WHERE b.title = 'Statistics for Skeptics'
  AND o.status <> 'cancelled';`,
    check: { kind: 'result' },
    hints: [
      'Join the book to its order lines and their orders, filter to this book and to non-cancelled orders, then aggregate everything into one row.',
      'Different questions need different aggregates: `count(DISTINCT ...)` for orders and customers, `sum` for copies and revenue, `min`/`max` for the first and last dates.',
      `SELECT count(DISTINCT o.id), count(DISTINCT ___), sum(___), round(sum(oi.quantity * oi.unit_price), 2), min(___), max(___)
FROM books b
JOIN order_items oi ON oi.book_id = b.id
JOIN orders o ON o.id = oi.order_id
WHERE b.title = 'Statistics for Skeptics' AND o.status <> 'cancelled';`,
    ],
    explanation: `After the joins, each row is one order line for this book. Several customers bought it more than once, so \`count(o.customer_id)\` (24) overstates the number of buyers; \`count(DISTINCT o.customer_id)\` gives the 19 real people. Copies are \`sum(oi.quantity)\`, not \`count(*)\`: some lines were for three copies.

\`min\` and \`max\` on ISO dates return the earliest and latest dates, because \`YYYY-MM-DD\` text sorts chronologically. Without the status filter, two cancelled orders inflate every number.`,
    difficulty: 'easy',
    wrongAnswers: [
      "SELECT count(DISTINCT o.id), count(DISTINCT o.customer_id), sum(oi.quantity), round(sum(oi.quantity * oi.unit_price), 2), min(o.order_date), max(o.order_date) FROM books b JOIN order_items oi ON oi.book_id = b.id JOIN orders o ON o.id = oi.order_id WHERE b.title = 'Statistics for Skeptics';",
      "SELECT count(DISTINCT o.id), count(o.customer_id), sum(oi.quantity), round(sum(oi.quantity * oi.unit_price), 2), min(o.order_date), max(o.order_date) FROM books b JOIN order_items oi ON oi.book_id = b.id JOIN orders o ON o.id = oi.order_id WHERE b.title = 'Statistics for Skeptics' AND o.status <> 'cancelled';",
      "SELECT count(DISTINCT o.id), count(DISTINCT o.customer_id), count(*), round(sum(oi.quantity * oi.unit_price), 2), min(o.order_date), max(o.order_date) FROM books b JOIN order_items oi ON oi.book_id = b.id JOIN orders o ON o.id = oi.order_id WHERE b.title = 'Statistics for Skeptics' AND o.status <> 'cancelled';",
    ],
  },
  {
    id: 'c6-category-insights',
    title: 'Category Insights',
    prompt: `Give the merchandising team an overview of **every** category, including categories with no books of their own (the top-level sections and Poetry).

Columns, in order:

1. category \`name\`
2. number of books in the category (\`0\` if none)
3. average price, \`ROUND(AVG(price), 2)\` (\`NULL\` if the category has no books)
4. total copies in stock (\`0\` if none)

Count only books whose \`category_id\` is that category (don't roll sub-categories up into their parents). Sort by number of books, highest first, then by name.`,
    dataset: 'bookstore',
    solution: `SELECT c.name,
       count(b.id) AS books,
       round(avg(b.price), 2) AS avg_price,
       coalesce(sum(b.stock), 0) AS stock
FROM categories c
LEFT JOIN books b ON b.category_id = c.id
GROUP BY c.id, c.name
ORDER BY books DESC, c.name;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Start from `categories` and keep categories without books: that needs a LEFT JOIN to `books` before grouping.',
      'An empty category still produces one row with NULL book columns. `count(b.id)` counts those NULLs as 0, but `count(*)` counts the row itself. `sum` of nothing is NULL, so turn it into 0 with `coalesce(..., 0)` or `total()`.',
      `SELECT c.name, count(___), round(avg(b.price), 2), coalesce(sum(b.stock), ___)
FROM categories c
LEFT JOIN books b ON b.category_id = c.id
GROUP BY c.id, c.name
ORDER BY ___ DESC, c.name;`,
    ],
    explanation: `The LEFT JOIN gives each empty category a single row whose \`books\` columns are all NULL. That's why the count must be \`count(b.id)\`: it skips the NULL and reports 0, while \`count(*)\` would count the padded row and claim each empty category has one book.

\`avg\` over no values is NULL, which is the honest answer, but a stock total of "unknown" isn't, so \`coalesce(sum(b.stock), 0)\` (or SQLite's \`total(b.stock)\`) turns it into 0. An INNER JOIN would silently hide the four empty categories.`,
    difficulty: 'medium',
    wrongAnswers: [
      'SELECT c.name, count(b.id) AS books, round(avg(b.price), 2), coalesce(sum(b.stock), 0) FROM categories c JOIN books b ON b.category_id = c.id GROUP BY c.id, c.name ORDER BY books DESC, c.name;',
      'SELECT c.name, count(*) AS books, round(avg(b.price), 2), coalesce(sum(b.stock), 0) FROM categories c LEFT JOIN books b ON b.category_id = c.id GROUP BY c.id, c.name ORDER BY books DESC, c.name;',
      'SELECT c.name, count(b.id) AS books, round(avg(b.price), 2), sum(b.stock) FROM categories c LEFT JOIN books b ON b.category_id = c.id GROUP BY c.id, c.name ORDER BY books DESC, c.name;',
    ],
  },
  {
    id: 'c6-author-tier-analysis',
    title: 'Author Tier Analysis',
    prompt: `The shop sorts books into price tiers: **budget** (under 15), **standard** (15 up to and including 30) and **premium** (over 30). For each author **who has at least one book**, show how their books spread across the tiers.

Columns, in order:

1. author \`name\`
2. total number of books
3. number of budget books
4. number of standard books
5. number of premium books

Sort by author name.`,
    dataset: 'bookstore',
    solution: `SELECT a.name,
       count(*) AS books,
       count(*) FILTER (WHERE b.price < 15)              AS budget,
       count(*) FILTER (WHERE b.price BETWEEN 15 AND 30) AS standard,
       count(*) FILTER (WHERE b.price > 30)              AS premium
FROM authors a
JOIN books b ON b.author_id = a.id
GROUP BY a.id, a.name
ORDER BY a.name;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'One row per author, and several counts that each look at a different subset of the author\'s books: conditional aggregation.',
      "Use `count(*) FILTER (WHERE ...)` once per tier. An inner join keeps only authors who have books.",
      `SELECT a.name, count(*),
       count(*) FILTER (WHERE b.price < 15),
       count(*) FILTER (WHERE ___),
       count(*) FILTER (WHERE ___)
FROM authors a JOIN books b ON b.author_id = a.id
GROUP BY a.id, a.name
ORDER BY a.name;`,
    ],
    explanation: `Each FILTER feeds only matching rows into its own count, so one pass over the joined rows fills all three tier columns. The three tiers don't overlap and cover every price, so they always add up to the total, which is a handy self-check.

The portable version uses CASE: \`sum(CASE WHEN b.price < 15 THEN 1 ELSE 0 END)\`. A common slip is \`count(b.price < 15)\`: the comparison produces 0 or 1, both non-NULL, so it counts every book.`,
    difficulty: 'medium',
    wrongAnswers: [
      'SELECT a.name, count(*), count(b.price < 15), count(b.price BETWEEN 15 AND 30), count(b.price > 30) FROM authors a JOIN books b ON b.author_id = a.id GROUP BY a.id, a.name ORDER BY a.name;',
      'SELECT a.name, count(b.id), count(b.id) FILTER (WHERE b.price < 15), count(b.id) FILTER (WHERE b.price BETWEEN 15 AND 30), count(b.id) FILTER (WHERE b.price > 30) FROM authors a LEFT JOIN books b ON b.author_id = a.id GROUP BY a.id, a.name ORDER BY a.name;',
      'SELECT a.name, count(*), sum(b.price) FILTER (WHERE b.price < 15), sum(b.price) FILTER (WHERE b.price BETWEEN 15 AND 30), sum(b.price) FILTER (WHERE b.price > 30) FROM authors a JOIN books b ON b.author_id = a.id GROUP BY a.id, a.name ORDER BY a.name;',
    ],
  },
  {
    id: 'c6-author-book-stats',
    title: 'Author Book Stats',
    prompt: `Produce a fact sheet for **every** author, including authors with no books yet. Columns, in order:

1. author \`name\`
2. number of books (\`0\` if none)
3. average page count of their books, \`ROUND(AVG(pages), 2)\`, counting only books whose page count is known (\`NULL\` if none is known)
4. the earliest \`published_date\` among their books
5. the latest \`published_date\` among their books

Sort by number of books, highest first, then by name.`,
    dataset: 'bookstore',
    solution: `SELECT a.name,
       count(b.id) AS books,
       round(avg(b.pages), 2) AS avg_pages,
       min(b.published_date) AS first_published,
       max(b.published_date) AS latest_published
FROM authors a
LEFT JOIN books b ON b.author_id = a.id
GROUP BY a.id, a.name
ORDER BY books DESC, a.name;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Authors without books must appear, so start from `authors` and LEFT JOIN `books`, then group by author.',
      'Count a column from `books` (not `*`) so authors with no books get 0. `avg` already ignores NULL page counts, which is what the task asks for.',
      `SELECT a.name, count(___), round(avg(b.pages), 2), min(b.published_date), max(___)
FROM authors a
LEFT JOIN books b ON b.author_id = a.id
GROUP BY a.id, a.name
ORDER BY ___ DESC, a.name;`,
    ],
    explanation: `\`avg(b.pages)\` divides the known page counts by how many are known: Amara Diallo has three books but only two page counts, so her average is over two. Replacing NULLs with 0 first (\`avg(coalesce(b.pages, 0))\`) would drag her average down to 140 as if one book had no pages at all.

Leo Fontaine and Ruth Abernathy have no books: the LEFT JOIN keeps them, \`count(b.id)\` reports 0, and the other aggregates are NULL because there's nothing to average or compare. \`count(*)\` would wrongly give them 1.`,
    difficulty: 'medium',
    wrongAnswers: [
      'SELECT a.name, count(*) AS books, round(avg(b.pages), 2), min(b.published_date), max(b.published_date) FROM authors a LEFT JOIN books b ON b.author_id = a.id GROUP BY a.id, a.name ORDER BY books DESC, a.name;',
      'SELECT a.name, count(b.id) AS books, round(avg(b.pages), 2), min(b.published_date), max(b.published_date) FROM authors a JOIN books b ON b.author_id = a.id GROUP BY a.id, a.name ORDER BY books DESC, a.name;',
      'SELECT a.name, count(b.id) AS books, round(avg(coalesce(b.pages, 0)), 2), min(b.published_date), max(b.published_date) FROM authors a LEFT JOIN books b ON b.author_id = a.id GROUP BY a.id, a.name ORDER BY books DESC, a.name;',
    ],
  },
  {
    id: 'c6-daily-sales-report',
    title: 'Daily Sales Report',
    prompt: `Build a daily sales report for **November 2024** (2024-11-01 to 2024-11-30, inclusive), counting only orders that were **not cancelled**. One row per day that had at least one such order.

Columns, in order:

1. \`order_date\`
2. number of orders
3. number of copies sold
4. revenue, \`ROUND(SUM(quantity * unit_price), 2)\`

Sort by date.`,
    dataset: 'bookstore',
    solution: `SELECT o.order_date,
       count(DISTINCT o.id) AS orders,
       sum(oi.quantity) AS copies,
       round(sum(oi.quantity * oi.unit_price), 2) AS revenue
FROM orders o
JOIN order_items oi ON oi.order_id = o.id
WHERE o.status <> 'cancelled'
  AND o.order_date BETWEEN '2024-11-01' AND '2024-11-30'
GROUP BY o.order_date
ORDER BY o.order_date;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Join orders to their lines, filter the month and the status in WHERE, then group by the date.',
      'After the join, one row is one order **line**, so the number of orders per day is `count(DISTINCT o.id)`.',
      `SELECT o.order_date, count(DISTINCT ___), sum(oi.quantity), round(sum(oi.quantity * oi.unit_price), 2)
FROM orders o JOIN order_items oi ON oi.order_id = o.id
WHERE o.status <> 'cancelled' AND o.order_date BETWEEN ___ AND ___
GROUP BY o.order_date
ORDER BY o.order_date;`,
    ],
    explanation: `Grouping by \`order_date\` gives one bucket per day. Because the join produced one row per order line, \`count(*)\` would report 3 orders on 2024-11-03 when there was one order with three lines; \`count(DISTINCT o.id)\` counts the orders themselves.

Days without sales don't appear at all: GROUP BY only creates groups for values that exist. Producing a row for *every* calendar day (with zeros) needs a generated list of dates, a job for the recursive CTEs in the Subqueries and CTEs chapter.`,
    difficulty: 'medium',
    wrongAnswers: [
      "SELECT o.order_date, count(*), sum(oi.quantity), round(sum(oi.quantity * oi.unit_price), 2) FROM orders o JOIN order_items oi ON oi.order_id = o.id WHERE o.status <> 'cancelled' AND o.order_date BETWEEN '2024-11-01' AND '2024-11-30' GROUP BY o.order_date ORDER BY o.order_date;",
      "SELECT o.order_date, count(DISTINCT o.id), sum(oi.quantity), round(sum(oi.quantity * oi.unit_price), 2) FROM orders o JOIN order_items oi ON oi.order_id = o.id WHERE o.order_date BETWEEN '2024-11-01' AND '2024-11-30' GROUP BY o.order_date ORDER BY o.order_date;",
      "SELECT o.order_date, count(DISTINCT o.id), sum(oi.quantity), round(sum(oi.quantity * oi.unit_price), 2) FROM orders o JOIN order_items oi ON oi.order_id = o.id WHERE o.status <> 'cancelled' AND o.order_date >= '2024-11-01' AND o.order_date < '2024-11-30' GROUP BY o.order_date ORDER BY o.order_date;",
    ],
  },
  {
    id: 'c6-publisher-stats',
    title: 'Publisher Stats',
    prompt: `Summarise the catalogue by publisher. Self-published books (with a NULL \`publisher_id\`) must form **their own row**, with \`NULL\` as the publisher name and country.

Columns, in order:

1. publisher \`name\`
2. publisher \`country\`
3. number of books
4. number of **different** authors
5. average price, \`ROUND(AVG(price), 2)\`

Sort by number of books, highest first, then by publisher name.`,
    dataset: 'bookstore',
    solution: `SELECT p.name,
       p.country,
       count(*) AS books,
       count(DISTINCT b.author_id) AS authors,
       round(avg(b.price), 2) AS avg_price
FROM books b
LEFT JOIN publishers p ON p.id = b.publisher_id
GROUP BY p.id, p.name, p.country
ORDER BY books DESC, p.name;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Self-published books have no publisher row to join to. Start from `books` and keep them with a LEFT JOIN to `publishers`.',
      'Group by the publisher. All self-published books then share a NULL publisher id and land in one group. Authors repeat across books, so count them with DISTINCT.',
      `SELECT p.name, p.country, count(*), count(DISTINCT ___), round(avg(b.price), 2)
FROM books b
LEFT JOIN publishers p ON p.id = b.publisher_id
GROUP BY p.id, p.name, p.country
ORDER BY ___ DESC, p.name;`,
    ],
    explanation: `Starting from \`books\` with a LEFT JOIN keeps the three self-published books; their publisher columns are NULL, and GROUP BY puts all those NULLs into a single group. An INNER JOIN, or starting from \`publishers\`, would drop them.

Byte & Quill publishes 11 books by 6 authors: \`count(b.author_id)\` without DISTINCT would report 11 "authors". If you'd rather show a label than NULL, \`coalesce(p.name, 'Self-published')\` does it in the SELECT list.`,
    difficulty: 'medium',
    wrongAnswers: [
      'SELECT p.name, p.country, count(*) AS books, count(DISTINCT b.author_id), round(avg(b.price), 2) FROM books b JOIN publishers p ON p.id = b.publisher_id GROUP BY p.id, p.name, p.country ORDER BY books DESC, p.name;',
      'SELECT p.name, p.country, count(*) AS books, count(b.author_id), round(avg(b.price), 2) FROM books b LEFT JOIN publishers p ON p.id = b.publisher_id GROUP BY p.id, p.name, p.country ORDER BY books DESC, p.name;',
      'SELECT p.name, p.country, count(b.id) AS books, count(DISTINCT b.author_id), round(avg(b.price), 2) FROM publishers p LEFT JOIN books b ON b.publisher_id = p.id GROUP BY p.id, p.name, p.country ORDER BY books DESC, p.name;',
    ],
  },
  {
    id: 'c6-high-value-publishers',
    title: 'High Value Publishers',
    prompt: `Which publishers have earned **more than 1,400** in revenue from orders that were **not cancelled**? Revenue is \`SUM(quantity * unit_price)\` over the order lines of their books.

Columns, in order:

1. publisher \`name\`
2. number of **orders** that included at least one of their books
3. number of copies sold
4. revenue, \`ROUND(SUM(quantity * unit_price), 2)\`

Sort by revenue, highest first.`,
    dataset: 'bookstore',
    solution: `SELECT p.name,
       count(DISTINCT o.id) AS orders,
       sum(oi.quantity) AS copies,
       round(sum(oi.quantity * oi.unit_price), 2) AS revenue
FROM publishers p
JOIN books b        ON b.publisher_id = p.id
JOIN order_items oi ON oi.book_id = b.id
JOIN orders o       ON o.id = oi.order_id
WHERE o.status <> 'cancelled'
GROUP BY p.id, p.name
HAVING sum(oi.quantity * oi.unit_price) > 1400
ORDER BY revenue DESC;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Walk from publishers to books to order lines to orders, group by publisher, and filter twice: rows (status) and groups (revenue).',
      'The status test belongs in WHERE; the revenue test is about the whole group, so it belongs in HAVING. One order can contain several of a publisher\'s books, so count orders with DISTINCT.',
      `SELECT p.name, count(DISTINCT o.id), sum(oi.quantity), round(sum(oi.quantity * oi.unit_price), 2) AS revenue
FROM publishers p
JOIN books b ON b.publisher_id = p.id
JOIN order_items oi ON oi.book_id = b.id
JOIN orders o ON o.id = oi.order_id
WHERE ___
GROUP BY p.id, p.name
HAVING ___ > 1400
ORDER BY revenue DESC;`,
    ],
    explanation: `The query follows the logical order exactly: joins build one row per order line, WHERE drops cancelled lines, GROUP BY makes one bucket per publisher, HAVING keeps buckets whose total passes 1,400. Three publishers qualify.

Leave the status filter out and Saffron Pages crosses the line on cancelled sales (1,530.60 with them, 1,330.65 without). Counting orders with \`count(*)\` counts lines instead, overstating orders whenever someone bought two books from the same publisher at once. A per-line test like \`WHERE oi.quantity * oi.unit_price > 1400\` asks a different question entirely, and no single line is that large.`,
    difficulty: 'hard',
    wrongAnswers: [
      'SELECT p.name, count(DISTINCT o.id), sum(oi.quantity), round(sum(oi.quantity * oi.unit_price), 2) AS revenue FROM publishers p JOIN books b ON b.publisher_id = p.id JOIN order_items oi ON oi.book_id = b.id JOIN orders o ON o.id = oi.order_id GROUP BY p.id, p.name HAVING sum(oi.quantity * oi.unit_price) > 1400 ORDER BY revenue DESC;',
      "SELECT p.name, count(*), sum(oi.quantity), round(sum(oi.quantity * oi.unit_price), 2) AS revenue FROM publishers p JOIN books b ON b.publisher_id = p.id JOIN order_items oi ON oi.book_id = b.id JOIN orders o ON o.id = oi.order_id WHERE o.status <> 'cancelled' GROUP BY p.id, p.name HAVING sum(oi.quantity * oi.unit_price) > 1400 ORDER BY revenue DESC;",
      "SELECT p.name, count(DISTINCT o.id), sum(oi.quantity), round(sum(oi.quantity * oi.unit_price), 2) AS revenue FROM publishers p JOIN books b ON b.publisher_id = p.id JOIN order_items oi ON oi.book_id = b.id JOIN orders o ON o.id = oi.order_id WHERE o.status <> 'cancelled' AND oi.quantity * oi.unit_price > 1400 GROUP BY p.id, p.name ORDER BY revenue DESC;",
    ],
  },
  {
    id: 'c6-premium-authors',
    title: 'Premium Authors',
    prompt: `Marketing defines a **premium author** as one who has **at least two books**, whose books have an **average list price above 35**, and who has **no book priced under 25**.

Columns, in order:

1. author \`name\`
2. number of books
3. average price, \`ROUND(AVG(price), 2)\`
4. the price of their cheapest book

Sort by average price, highest first, then by name.`,
    dataset: 'bookstore',
    solution: `SELECT a.name,
       count(*) AS books,
       round(avg(b.price), 2) AS avg_price,
       min(b.price) AS cheapest
FROM authors a
JOIN books b ON b.author_id = a.id
GROUP BY a.id, a.name
HAVING count(*) >= 2
   AND avg(b.price) > 35
   AND min(b.price) >= 25
ORDER BY avg_price DESC, a.name;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'All three conditions describe an author\'s *whole* list of books, so they are group conditions.',
      '"No book under 25" is the same as "the cheapest book is at least 25": `min(b.price) >= 25`. Combine the three tests with AND in HAVING.',
      `SELECT a.name, count(*), round(avg(b.price), 2) AS avg_price, min(b.price)
FROM authors a JOIN books b ON b.author_id = a.id
GROUP BY a.id, a.name
HAVING count(*) >= 2 AND ___ AND ___
ORDER BY avg_price DESC, a.name;`,
    ],
    explanation: `"No book under 25" is a statement about every book an author has, which turns into a single group test: the cheapest one is at least 25. HAVING can combine any number of such tests with AND and OR.

Putting \`b.price >= 25\` in WHERE instead changes the question: it throws away the cheap books *before* averaging, so authors like Omar Haddad (one book at 19.99) look premium based on their remaining books. Use WHERE to choose which rows count; use HAVING to judge the group.`,
    difficulty: 'medium',
    wrongAnswers: [
      'SELECT a.name, count(*), round(avg(b.price), 2) AS avg_price, min(b.price) FROM authors a JOIN books b ON b.author_id = a.id WHERE b.price >= 25 GROUP BY a.id, a.name HAVING count(*) >= 2 AND avg(b.price) > 35 ORDER BY avg_price DESC, a.name;',
      'SELECT a.name, count(*), round(avg(b.price), 2) AS avg_price, min(b.price) FROM authors a JOIN books b ON b.author_id = a.id GROUP BY a.id, a.name HAVING count(*) >= 2 AND avg(b.price) > 35 ORDER BY avg_price DESC, a.name;',
      'SELECT a.name, count(*), round(avg(b.price), 2) AS avg_price, min(b.price) FROM authors a JOIN books b ON b.author_id = a.id GROUP BY a.id, a.name HAVING count(*) >= 2 AND avg(b.price) > 35 AND max(b.price) >= 25 ORDER BY avg_price DESC, a.name;',
    ],
  },
  {
    id: 'c6-sales-analysis',
    title: 'Sales Analysis',
    prompt: `Build a month-by-month view of **2024** (orders dated 2024-01-01 to 2024-12-31). One row per month, with these columns in order:

1. the month as \`YYYY-MM\`
2. number of orders that were **not** cancelled
3. number of **cancelled** orders
4. revenue from non-cancelled orders, \`ROUND(..., 2)\`
5. "lost" revenue on cancelled orders, \`ROUND(..., 2)\`, showing \`0\` (not NULL) in months without cancellations

Revenue is \`SUM(quantity * unit_price)\`. Sort by month.`,
    dataset: 'bookstore',
    solution: `SELECT strftime('%Y-%m', o.order_date) AS month,
       count(DISTINCT o.id) FILTER (WHERE o.status <> 'cancelled') AS orders,
       count(DISTINCT o.id) FILTER (WHERE o.status = 'cancelled')  AS cancelled_orders,
       round(sum(oi.quantity * oi.unit_price) FILTER (WHERE o.status <> 'cancelled'), 2) AS revenue,
       round(total(oi.quantity * oi.unit_price) FILTER (WHERE o.status = 'cancelled'), 2) AS lost_revenue
FROM orders o
JOIN order_items oi ON oi.order_id = o.id
WHERE o.order_date BETWEEN '2024-01-01' AND '2024-12-31'
GROUP BY month
ORDER BY month;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Cancelled and non-cancelled orders must both stay in the rows, because some columns count one kind and some the other. So the status can\'t go in WHERE; give each aggregate its own FILTER.',
      'After joining order lines, count orders with `count(DISTINCT o.id) FILTER (WHERE ...)`. For lost revenue, `sum` of nothing is NULL: use `total(...)` or `coalesce(sum(...), 0)`.',
      `SELECT strftime('%Y-%m', o.order_date) AS month,
       count(DISTINCT o.id) FILTER (WHERE o.status <> 'cancelled'),
       count(DISTINCT o.id) FILTER (WHERE ___),
       round(sum(oi.quantity * oi.unit_price) FILTER (WHERE o.status <> 'cancelled'), 2),
       round(total(oi.quantity * oi.unit_price) FILTER (WHERE ___), 2)
FROM orders o JOIN order_items oi ON oi.order_id = o.id
WHERE o.order_date BETWEEN '2024-01-01' AND '2024-12-31'
GROUP BY month
ORDER BY month;`,
    ],
    explanation: `This is conditional aggregation at full stretch: one pass over the 2024 order lines, and four aggregates that each pick their own rows with FILTER. Filtering the status in WHERE would make the cancelled columns impossible to compute.

Three details matter. Rows are order *lines*, so orders need \`count(DISTINCT o.id)\`: January's two cancelled orders had six lines between them. \`sum\` over no rows is NULL, so months without cancellations need \`total()\` or \`coalesce(sum(...), 0)\` to show 0. And the month label needs the year, which \`strftime('%Y-%m', ...)\` provides.`,
    difficulty: 'hard',
    wrongAnswers: [
      "SELECT strftime('%Y-%m', o.order_date) AS month, count(*) FILTER (WHERE o.status <> 'cancelled'), count(*) FILTER (WHERE o.status = 'cancelled'), round(sum(oi.quantity * oi.unit_price) FILTER (WHERE o.status <> 'cancelled'), 2), round(total(oi.quantity * oi.unit_price) FILTER (WHERE o.status = 'cancelled'), 2) FROM orders o JOIN order_items oi ON oi.order_id = o.id WHERE o.order_date BETWEEN '2024-01-01' AND '2024-12-31' GROUP BY month ORDER BY month;",
      "SELECT strftime('%Y-%m', o.order_date) AS month, count(DISTINCT o.id) FILTER (WHERE o.status <> 'cancelled'), count(DISTINCT o.id) FILTER (WHERE o.status = 'cancelled'), round(sum(oi.quantity * oi.unit_price) FILTER (WHERE o.status <> 'cancelled'), 2), round(sum(oi.quantity * oi.unit_price) FILTER (WHERE o.status = 'cancelled'), 2) FROM orders o JOIN order_items oi ON oi.order_id = o.id WHERE o.order_date BETWEEN '2024-01-01' AND '2024-12-31' GROUP BY month ORDER BY month;",
      "SELECT strftime('%Y-%m', o.order_date) AS month, count(DISTINCT o.id) FILTER (WHERE o.status <> 'cancelled'), count(DISTINCT o.id) FILTER (WHERE o.status = 'cancelled'), round(sum(oi.quantity * oi.unit_price) FILTER (WHERE o.status <> 'cancelled'), 2), round(total(oi.quantity * oi.unit_price) FILTER (WHERE o.status = 'cancelled'), 2) FROM orders o JOIN order_items oi ON oi.order_id = o.id WHERE o.order_date BETWEEN '2024-01-01' AND '2024-12-31' AND o.status <> 'cancelled' GROUP BY month ORDER BY month;",
      "SELECT strftime('%Y-%m', o.order_date) AS month, count(DISTINCT o.id), count(DISTINCT o.id) FILTER (WHERE o.status = 'cancelled'), round(sum(oi.quantity * oi.unit_price), 2), round(total(oi.quantity * oi.unit_price) FILTER (WHERE o.status = 'cancelled'), 2) FROM orders o JOIN order_items oi ON oi.order_id = o.id WHERE o.order_date BETWEEN '2024-01-01' AND '2024-12-31' GROUP BY month ORDER BY month;",
    ],
  },
  {
    id: 'c6-employee-performance',
    title: 'Employee Performance',
    prompt: `The retail director wants a scorecard for **everyone in the Sales department**, including staff who haven't handled any orders. Count only orders that were **not cancelled**.

Columns, in order:

1. employee \`name\`
2. \`title\`
3. number of orders they handled (\`0\` if none)
4. revenue from those orders, \`ROUND(..., 2)\`, \`0\` if none
5. average order value: revenue divided by the number of orders, \`ROUND(..., 2)\`, \`NULL\` for staff with no orders

Revenue is \`SUM(quantity * unit_price)\`. Sort by revenue, highest first, then by name.`,
    dataset: 'bookstore',
    solution: `SELECT e.name,
       e.title,
       count(DISTINCT o.id) AS orders,
       round(total(oi.quantity * oi.unit_price), 2) AS revenue,
       round(total(oi.quantity * oi.unit_price) / count(DISTINCT o.id), 2) AS avg_order_value
FROM employees e
LEFT JOIN orders o       ON o.employee_id = e.id AND o.status <> 'cancelled'
LEFT JOIN order_items oi ON oi.order_id = o.id
WHERE e.department = 'Sales'
GROUP BY e.id, e.name, e.title
ORDER BY revenue DESC, e.name;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Staff without orders must stay, so LEFT JOIN from `employees` to `orders` and on to `order_items`. Where does the status condition go so that it doesn\'t throw those staff away?',
      'Put `o.status <> \'cancelled\'` in the ON clause (a WHERE test on `orders` would remove the NULL-padded rows). Count orders with `count(DISTINCT o.id)`, and use `total()` so an empty revenue is 0. SQLite returns NULL when you divide by zero.',
      `SELECT e.name, e.title, count(DISTINCT o.id),
       round(total(oi.quantity * oi.unit_price), 2) AS revenue,
       round(total(oi.quantity * oi.unit_price) / count(DISTINCT ___), 2)
FROM employees e
LEFT JOIN orders o ON o.employee_id = e.id AND ___
LEFT JOIN order_items oi ON oi.order_id = o.id
WHERE e.department = 'Sales'
GROUP BY e.id, e.name, e.title
ORDER BY revenue DESC, e.name;`,
    ],
    explanation: `This combines the LEFT JOIN rule from the Multi-Table Queries chapter with aggregation. The status test lives in ON, so cancelled orders simply don't match while Martin Osei (Head of Retail, no orders) is kept with NULL-padded rows. \`count(DISTINCT o.id)\` then gives him 0 and \`total()\` gives 0.0 revenue.

The average order value is total revenue divided by the number of *orders*, not \`avg(quantity * unit_price)\`, which would be the average *line*. For Martin it's 0.0 / 0: SQLite returns NULL for division by zero, which is exactly the "no orders, no average" answer wanted. PostgreSQL and SQL Server raise an error instead; there you'd write \`revenue / NULLIF(orders, 0)\`.`,
    difficulty: 'hard',
    wrongAnswers: [
      "SELECT e.name, e.title, count(DISTINCT o.id), round(total(oi.quantity * oi.unit_price), 2) AS revenue, round(total(oi.quantity * oi.unit_price) / count(DISTINCT o.id), 2) FROM employees e LEFT JOIN orders o ON o.employee_id = e.id LEFT JOIN order_items oi ON oi.order_id = o.id WHERE e.department = 'Sales' AND o.status <> 'cancelled' GROUP BY e.id, e.name, e.title ORDER BY revenue DESC, e.name;",
      "SELECT e.name, e.title, count(o.id), round(total(oi.quantity * oi.unit_price), 2) AS revenue, round(total(oi.quantity * oi.unit_price) / count(o.id), 2) FROM employees e LEFT JOIN orders o ON o.employee_id = e.id AND o.status <> 'cancelled' LEFT JOIN order_items oi ON oi.order_id = o.id WHERE e.department = 'Sales' GROUP BY e.id, e.name, e.title ORDER BY revenue DESC, e.name;",
      "SELECT e.name, e.title, count(DISTINCT o.id), round(total(oi.quantity * oi.unit_price), 2) AS revenue, round(avg(oi.quantity * oi.unit_price), 2) FROM employees e LEFT JOIN orders o ON o.employee_id = e.id AND o.status <> 'cancelled' LEFT JOIN order_items oi ON oi.order_id = o.id WHERE e.department = 'Sales' GROUP BY e.id, e.name, e.title ORDER BY revenue DESC, e.name;",
      "SELECT e.name, e.title, count(DISTINCT o.id), round(sum(oi.quantity * oi.unit_price), 2) AS revenue, round(sum(oi.quantity * oi.unit_price) / count(DISTINCT o.id), 2) FROM employees e LEFT JOIN orders o ON o.employee_id = e.id AND o.status <> 'cancelled' LEFT JOIN order_items oi ON oi.order_id = o.id WHERE e.department = 'Sales' GROUP BY e.id, e.name, e.title ORDER BY revenue DESC, e.name;",
    ],
  },
];
