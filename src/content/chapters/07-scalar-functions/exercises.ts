import type { Exercise } from '../../types';

export const exercises: Exercise[] = [
  // Lesson 1 — What are they?
  {
    id: 'c7-long-titles',
    title: 'Titles that get cut off',
    prompt: `The website's product cards cut off long titles. List every book whose title is **longer than 22 characters**.

Return \`title\` and the number of characters in it, sorted by that length (longest first), then by \`title\` A→Z.`,
    dataset: 'bookstore',
    solution: `SELECT title, length(title) AS chars
FROM books
WHERE length(title) > 22
ORDER BY chars DESC, title;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'The `length()` function counts the characters in a text value. You need it in three places.',
      'Use `length(title)` in SELECT (as a column), in WHERE (to filter) and in ORDER BY (to sort).',
      'SELECT title, length(title) AS chars FROM books WHERE ___ > 22 ORDER BY ___ DESC, title;',
    ],
    explanation: `A scalar function can appear in every clause: here \`length()\` produces a column, filters rows and drives the sort. WHERE repeats the expression rather than using the alias \`chars\`, because WHERE runs before SELECT in the logical order — ORDER BY runs after, so it can use the alias.

Five titles are exactly 23 characters long, which is why the tie-breaker on \`title\` is needed for a stable order.`,
    difficulty: 'easy',
    wrongAnswers: [
      'SELECT title, length(title) AS chars FROM books WHERE length(title) >= 22 ORDER BY chars DESC, title;',
      'SELECT title, length(title) AS chars FROM books WHERE length(title) > 22 ORDER BY chars, title;',
      'SELECT title FROM books WHERE length(title) > 22 ORDER BY length(title) DESC, title;',
    ],
  },
  {
    id: 'c7-books-by-letter',
    title: 'Books by first letter',
    prompt: `The shop is printing an A–Z index. For each first letter of a book title, count how many titles start with it.

Return the letter and the number of books, but **only for letters that start at least 3 titles**. Sort by the count (highest first), then by the letter.`,
    dataset: 'bookstore',
    solution: `SELECT substr(title, 1, 1) AS letter, COUNT(*) AS books
FROM books
GROUP BY substr(title, 1, 1)
HAVING COUNT(*) >= 3
ORDER BY books DESC, letter;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'You need to group by a value computed from the title: its first character.',
      '`substr(title, 1, 1)` returns the first character. Use it in SELECT and GROUP BY, then filter the groups with HAVING.',
      'SELECT substr(title, 1, 1) AS letter, COUNT(*) AS books FROM books GROUP BY ___ HAVING ___ ORDER BY books DESC, letter;',
    ],
    explanation: `Grouping by \`substr(title, 1, 1)\` puts every title starting with the same letter into one group, even though no column stores that letter. HAVING then filters the groups — WHERE can't, because the count doesn't exist until the rows are grouped.

"T" dominates with 16 titles, thanks to all the books starting with "The".`,
    difficulty: 'medium',
    wrongAnswers: [
      'SELECT substr(title, 1, 1) AS letter, COUNT(*) AS books FROM books GROUP BY substr(title, 1, 1) HAVING COUNT(*) > 3 ORDER BY books DESC, letter;',
      'SELECT substr(title, 1, 2) AS letter, COUNT(*) AS books FROM books GROUP BY substr(title, 1, 2) HAVING COUNT(*) >= 3 ORDER BY books DESC, letter;',
      'SELECT substr(title, 1, 1) AS letter, COUNT(*) AS books FROM books GROUP BY substr(title, 1, 1) HAVING COUNT(*) >= 3 ORDER BY books, letter;',
    ],
  },

  // Lesson 2 — String Functions
  {
    id: 'c7-customer-initials',
    title: 'Initials for name badges',
    prompt: `Name badges for UK customers show initials with a dot after each letter, like \`E.G.\` for Emma Garcia.

Return \`id\` and the initials for every customer whose \`country\` is \`'UK'\`.`,
    dataset: 'bookstore',
    solution: `SELECT id, substr(first_name, 1, 1) || '.' || substr(last_name, 1, 1) || '.' AS initials
FROM customers
WHERE country = 'UK';`,
    check: { kind: 'result' },
    hints: [
      'Take the first character of each name, then glue the pieces together with the dots.',
      '`substr(first_name, 1, 1)` is the first letter (positions start at 1). Join text with `||`.',
      "SELECT id, substr(first_name, 1, 1) || '.' || ___ || '.' AS initials FROM customers WHERE country = 'UK';",
    ],
    explanation: `\`substr(text, 1, 1)\` returns one character starting at position 1, and \`||\` joins the four pieces. A common slip is \`substr(first_name, 0, 1)\`: positions in SQL start at **1**, and asking for one character starting at position 0 returns an empty string.

\`concat(substr(first_name, 1, 1), '.', substr(last_name, 1, 1), '.')\` works too.`,
    difficulty: 'easy',
    wrongAnswers: [
      "SELECT id, substr(first_name, 1, 1) || substr(last_name, 1, 1) AS initials FROM customers WHERE country = 'UK';",
      "SELECT id, substr(first_name, 0, 1) || '.' || substr(last_name, 0, 1) || '.' AS initials FROM customers WHERE country = 'UK';",
      "SELECT id, substr(first_name, 1, 1) || '.' || substr(last_name, 1, 1) AS initials FROM customers WHERE country = 'UK';",
    ],
  },
  {
    id: 'c7-book-slugs',
    title: 'URL slugs',
    prompt: `Each book's web address uses a *slug*: the title in **lowercase**, with **apostrophes and colons removed**, and **each space replaced by a hyphen**. For example, *The Clockmaker's Alibi* becomes \`the-clockmakers-alibi\` and *Small Wonders: Microbes* becomes \`small-wonders-microbes\`.

Return \`id\` and \`slug\` for the books in the Mystery (\`category_id\` 5) and Science (\`category_id\` 11) categories.`,
    dataset: 'bookstore',
    solution: `SELECT id,
       lower(replace(replace(replace(title, '''', ''), ':', ''), ' ', '-')) AS slug
FROM books
WHERE category_id IN (5, 11);`,
    check: { kind: 'result' },
    hints: [
      'Three replacements and one case change. Nest the functions and work from the inside out.',
      "`replace(title, ':', '')` removes colons. To write an apostrophe inside a SQL string, double it: `''''` is a string containing one apostrophe.",
      "SELECT id, lower(replace(replace(replace(title, '''', ''), ___, ''), ' ', ___)) AS slug FROM books WHERE category_id IN (5, 11);",
    ],
    explanation: `The innermost \`replace()\` removes apostrophes, the next removes colons, the outer one turns spaces into hyphens, and \`lower()\` wraps the lot. Order matters: if you replaced the colon with a hyphen instead of removing it, *Small Wonders: Microbes* would become \`small-wonders--microbes\` with a double hyphen.

Real slug generators also strip other punctuation and accents. That's usually done in application code, but the principle is the same.`,
    difficulty: 'medium',
    wrongAnswers: [
      "SELECT id, lower(replace(replace(title, ':', ''), ' ', '-')) AS slug FROM books WHERE category_id IN (5, 11);",
      "SELECT id, replace(replace(replace(title, '''', ''), ':', ''), ' ', '-') AS slug FROM books WHERE category_id IN (5, 11);",
      "SELECT id, lower(replace(replace(replace(title, '''', ''), ':', '-'), ' ', '-')) AS slug FROM books WHERE category_id IN (5, 11);",
    ],
  },

  // Lesson 3 — Numeric Functions
  {
    id: 'c7-shipping-boxes',
    title: 'Boxes of twelve',
    prompt: `The warehouse packs copies into boxes that hold **12 books** each. For every book, return \`title\`, \`stock\`, and the number of boxes needed to hold all of its copies.

A partly filled box still counts as a whole box, and a book with 0 copies needs 0 boxes.`,
    dataset: 'bookstore',
    solution: `SELECT title, stock, ceil(stock / 12.0) AS boxes
FROM books;`,
    check: { kind: 'result' },
    hints: [
      'Divide the stock by 12, then round the result *up* to a whole number.',
      '`ceil()` rounds up. Watch out: `stock / 12` is integer division and already throws the remainder away.',
      'SELECT title, stock, ceil(stock / ___) AS boxes FROM books;',
    ],
    explanation: `\`stock / 12.0\` keeps the fraction (13 copies → 1.083…), and \`ceil()\` rounds it up to 2 boxes. With \`stock / 12\` the division is done on integers, so 13 / 12 is already 1 before \`ceil()\` sees it.

A pure-integer alternative is \`(stock + 11) / 12\`. Beware of \`stock / 12 + 1\`: it over-counts whenever the stock is an exact multiple of 12, including 0.`,
    difficulty: 'easy',
    wrongAnswers: [
      'SELECT title, stock, stock / 12 AS boxes FROM books;',
      'SELECT title, stock, ceil(stock / 12) AS boxes FROM books;',
      'SELECT title, stock, stock / 12 + 1 AS boxes FROM books;',
      'SELECT title, stock, round(stock / 12.0) AS boxes FROM books;',
    ],
  },
  {
    id: 'c7-price-with-tax',
    title: 'Prices with sales tax',
    prompt: `Show shelf prices including **8% sales tax** for the Databases category (\`category_id\` 13).

Return \`title\`, \`price\`, and the price with tax **rounded to 2 decimal places**. Sort by \`price\` (highest first), then by \`title\`.`,
    dataset: 'bookstore',
    solution: `SELECT title, price, round(price * 1.08, 2) AS price_with_tax
FROM books
WHERE category_id = 13
ORDER BY price DESC, title;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Adding 8% is the same as multiplying by 1.08.',
      'Wrap the calculation in `round(..., 2)` to get cents.',
      'SELECT title, price, round(price * ___, 2) AS price_with_tax FROM books WHERE category_id = 13 ORDER BY ___;',
    ],
    explanation: `\`price * 1.08\` gives values like 53.9892; \`round(..., 2)\` turns that into 53.99. \`price + price * 0.08\` is equivalent. Multiplying by 0.08 alone would give only the tax, not the total.

Round once, at the end — not the price first and then the tax.`,
    difficulty: 'easy',
    wrongAnswers: [
      'SELECT title, price, price * 1.08 AS price_with_tax FROM books WHERE category_id = 13 ORDER BY price DESC, title;',
      'SELECT title, price, round(price * 0.08, 2) AS price_with_tax FROM books WHERE category_id = 13 ORDER BY price DESC, title;',
      'SELECT title, price, round(price * 1.08, 2) AS price_with_tax FROM books WHERE category_id = 13 ORDER BY price, title;',
    ],
  },

  // Lesson 4 — Date Functions
  {
    id: 'c7-days-on-sale',
    title: 'Days on sale',
    prompt: `Treat **2025-01-01** as today.

For books published in **2023 or later**, return \`title\`, \`published_date\`, and the number of whole days from the published date to 2025-01-01. Sort by that number of days (most first), then by \`title\`.`,
    dataset: 'bookstore',
    solution: `SELECT title,
       published_date,
       CAST(julianday('2025-01-01') - julianday(published_date) AS INTEGER) AS days_on_sale
FROM books
WHERE published_date >= '2023-01-01'
ORDER BY days_on_sale DESC, title;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Turn both dates into day numbers and subtract them.',
      "`julianday('2025-01-01') - julianday(published_date)` is the gap in days. Filter with a plain text comparison on `published_date`.",
      "SELECT title, published_date, CAST(julianday(___) - julianday(___) AS INTEGER) AS days_on_sale FROM books WHERE published_date >= ___ ORDER BY days_on_sale DESC, title;",
    ],
    explanation: `\`julianday()\` converts a date to a continuous day count, so subtracting two of them gives the days between. For plain dates the result is already whole; \`CAST(... AS INTEGER)\` makes that explicit and protects you if times ever appear.

Subtracting the text values directly (\`'2025-01-01' - published_date\`) doesn't do date maths: SQLite converts each string's leading number, so you get 2025 − 2023 = 2.`,
    difficulty: 'medium',
    wrongAnswers: [
      "SELECT title, published_date, CAST(julianday('2024-12-31') - julianday(published_date) AS INTEGER) AS days_on_sale FROM books WHERE published_date >= '2023-01-01' ORDER BY days_on_sale DESC, title;",
      "SELECT title, published_date, '2025-01-01' - published_date AS days_on_sale FROM books WHERE published_date >= '2023-01-01' ORDER BY days_on_sale DESC, title;",
      "SELECT title, published_date, CAST(julianday(published_date) - julianday('2025-01-01') AS INTEGER) AS days_on_sale FROM books WHERE published_date >= '2023-01-01' ORDER BY days_on_sale, title;",
    ],
  },
  {
    id: 'c7-orders-by-weekday',
    title: 'Busiest weekday',
    prompt: `Which day of the week is busiest? Count orders by weekday, **excluding cancelled orders**.

Return the weekday number as SQLite numbers it (\`0\` = Sunday … \`6\` = Saturday) and the number of orders, sorted by weekday number.`,
    dataset: 'bookstore',
    solution: `SELECT strftime('%w', order_date) AS weekday, COUNT(*) AS orders
FROM orders
WHERE status <> 'cancelled'
GROUP BY weekday
ORDER BY weekday;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Extract the day of the week from `order_date` and group by it.',
      "`strftime('%w', order_date)` gives 0–6 with Sunday as 0. Filter out cancelled orders in WHERE.",
      "SELECT strftime(___, order_date) AS weekday, COUNT(*) AS orders FROM orders WHERE ___ GROUP BY weekday ORDER BY weekday;",
    ],
    explanation: `\`%w\` is the day of the week; \`%W\` (capital) is the *week of the year*, a completely different number. Saturday (6) is the busiest day with 37 orders.

To show names instead of numbers, map them with CASE (last lesson of this chapter), or with a neat substring trick: \`substr('SunMonTueWedThuFriSat', 1 + 3 * strftime('%w', order_date), 3)\`.`,
    difficulty: 'medium',
    wrongAnswers: [
      "SELECT strftime('%w', order_date) AS weekday, COUNT(*) AS orders FROM orders GROUP BY weekday ORDER BY weekday;",
      "SELECT strftime('%W', order_date) AS weekday, COUNT(*) AS orders FROM orders WHERE status <> 'cancelled' GROUP BY weekday ORDER BY weekday;",
      "SELECT strftime('%d', order_date) AS weekday, COUNT(*) AS orders FROM orders WHERE status <> 'cancelled' GROUP BY weekday ORDER BY weekday;",
    ],
  },

  // Lesson 5 — Conversion Functions
  {
    id: 'c7-numeric-sort',
    title: 'Quantities stored as text',
    prompt: `A supplier's spreadsheet was imported into a table \`stock_import(sku TEXT, qty TEXT)\`. Every quantity arrived as **text**, and some have stray spaces around them.

Find the SKUs with **at least 30** copies. Return \`sku\` and the quantity **as a number**, sorted by quantity (largest first), then by \`sku\`.`,
    dataset: 'bookstore',
    setup: `CREATE TABLE stock_import (sku TEXT, qty TEXT);
INSERT INTO stock_import (sku, qty) VALUES
  ('BK-101', '12'), ('BK-102', '9'), ('BK-103', '100'), ('BK-104', '45'),
  ('BK-105', '7'), ('BK-106', '30'), ('BK-107', ' 64');`,
    solution: `SELECT sku, CAST(qty AS INTEGER) AS quantity
FROM stock_import
WHERE CAST(qty AS INTEGER) >= 30
ORDER BY CAST(qty AS INTEGER) DESC, sku;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Text compares character by character, so `qty >= 30` and `ORDER BY qty` both behave like a dictionary, not like numbers.',
      'Convert with `CAST(qty AS INTEGER)` everywhere you use the quantity: in SELECT, WHERE and ORDER BY.',
      'SELECT sku, CAST(qty AS INTEGER) AS quantity FROM stock_import WHERE ___ >= 30 ORDER BY ___ DESC, sku;',
    ],
    explanation: `Because \`qty\` is a TEXT column, \`qty >= 30\` converts 30 to the text \`'30'\` and compares as text: \`'9'\` and \`'7'\` pass (9 comes after 3), while \`'100'\` and \`' 64'\` fail. Casting first makes every comparison numeric. \`CAST\` also ignores the spaces around \`' 64'\`.

The lasting fix is to convert the column once when importing (or declare it \`INTEGER\`) so every later query gets numbers.`,
    difficulty: 'medium',
    wrongAnswers: [
      'SELECT sku, CAST(qty AS INTEGER) AS quantity FROM stock_import WHERE qty >= 30 ORDER BY qty DESC, sku;',
      'SELECT sku, CAST(qty AS INTEGER) AS quantity FROM stock_import WHERE CAST(qty AS INTEGER) >= 30 ORDER BY qty DESC, sku;',
      'SELECT sku, CAST(qty AS INTEGER) AS quantity FROM stock_import WHERE CAST(qty AS INTEGER) > 30 ORDER BY CAST(qty AS INTEGER) DESC, sku;',
    ],
  },
  {
    id: 'c7-recent-years',
    title: 'Books per recent year',
    prompt: `Count the books published in each year **from 2020 onwards**.

Return the year as an **integer** and the number of books, sorted by year.`,
    dataset: 'bookstore',
    solution: `SELECT CAST(strftime('%Y', published_date) AS INTEGER) AS year, COUNT(*) AS books
FROM books
WHERE CAST(strftime('%Y', published_date) AS INTEGER) >= 2020
GROUP BY year
ORDER BY year;`,
    check: { kind: 'result', ordered: true },
    hints: [
      "`strftime('%Y', published_date)` returns text, and text is never compared as a number with 2020.",
      'Wrap the year in `CAST(... AS INTEGER)` before comparing it, or compare the full date with a text value instead.',
      "SELECT CAST(strftime('%Y', published_date) AS INTEGER) AS year, COUNT(*) AS books FROM books WHERE ___ >= 2020 GROUP BY year ORDER BY year;",
    ],
    explanation: `Without the CAST, \`strftime('%Y', published_date) >= 2020\` compares text with a number. Neither side is a column, so SQLite doesn't convert, and any text counts as greater than any number: every one of the 25 publication years passes the filter.

\`WHERE published_date >= '2020-01-01'\` is an equally correct filter (text against text, and index-friendly).`,
    difficulty: 'medium',
    wrongAnswers: [
      "SELECT strftime('%Y', published_date) AS year, COUNT(*) AS books FROM books WHERE strftime('%Y', published_date) >= 2020 GROUP BY year ORDER BY year;",
      "SELECT CAST(strftime('%Y', published_date) AS INTEGER) AS year, COUNT(*) AS books FROM books WHERE CAST(strftime('%Y', published_date) AS INTEGER) > 2020 GROUP BY year ORDER BY year;",
      "SELECT CAST(strftime('%Y', published_date) AS INTEGER) AS year, COUNT(*) AS books FROM books GROUP BY year HAVING strftime('%Y', published_date) >= 2020 ORDER BY year;",
    ],
  },

  // Lesson 6 — Logical Functions
  {
    id: 'c7-status-order',
    title: 'Orders needing attention first',
    prompt: `The support dashboard lists every order placed **on or after 2024-10-01**, with the orders that need attention first: \`pending\`, then \`shipped\`, then \`delivered\`, then \`cancelled\`.

Within each status, show the **newest** orders first; if two orders share a date, the lower \`id\` comes first. Return \`id\`, \`order_date\` and \`status\`.`,
    dataset: 'bookstore',
    solution: `SELECT id, order_date, status
FROM orders
WHERE order_date >= '2024-10-01'
ORDER BY
  CASE status
    WHEN 'pending'   THEN 1
    WHEN 'shipped'   THEN 2
    WHEN 'delivered' THEN 3
    ELSE 4
  END,
  order_date DESC,
  id;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Alphabetical order puts `cancelled` first. Translate each status into a number that matches the priority, and sort by that number.',
      "Use a simple CASE in ORDER BY: `CASE status WHEN 'pending' THEN 1 ... END`, followed by the other sort keys.",
      "SELECT id, order_date, status FROM orders WHERE order_date >= '2024-10-01' ORDER BY CASE status WHEN 'pending' THEN 1 WHEN ___ THEN 2 WHEN ___ THEN 3 ELSE 4 END, ___, ___;",
    ],
    explanation: `The CASE expression turns each status into a sort key without appearing in the output. The extra keys break ties: newest date first within each status, then \`id\` for the two days that have two orders each.

\`ORDER BY status\` alone would sort alphabetically — cancelled, delivered, pending, shipped — which is exactly the order the support team doesn't want.`,
    difficulty: 'medium',
    wrongAnswers: [
      "SELECT id, order_date, status FROM orders WHERE order_date >= '2024-10-01' ORDER BY status, order_date DESC, id;",
      "SELECT id, order_date, status FROM orders WHERE order_date >= '2024-10-01' ORDER BY CASE status WHEN 'pending' THEN 1 WHEN 'shipped' THEN 2 WHEN 'delivered' THEN 3 ELSE 4 END, order_date, id;",
      "SELECT id, order_date, status FROM orders WHERE order_date >= '2024-10-01' ORDER BY CASE status WHEN 'pending' THEN 1 WHEN 'shipped' THEN 2 WHEN 'delivered' THEN 3 ELSE 4 END, order_date DESC, id DESC;",
    ],
  },
  {
    id: 'c7-stock-status',
    title: 'Stock status labels',
    prompt: `Label stock levels for books in the Databases (\`category_id\` 13) and Web Development (\`category_id\` 15) categories:

- \`'Out of stock'\` when stock is 0
- \`'Low'\` when stock is between 1 and 9
- \`'In stock'\` when stock is 10 or more

Return \`title\`, \`stock\` and the label.`,
    dataset: 'bookstore',
    solution: `SELECT title,
       stock,
       CASE
         WHEN stock = 0  THEN 'Out of stock'
         WHEN stock < 10 THEN 'Low'
         ELSE 'In stock'
       END AS stock_status
FROM books
WHERE category_id IN (13, 15);`,
    check: { kind: 'result' },
    hints: [
      'A searched CASE returns the result of the first WHEN that is true, so put the most specific condition first.',
      'Check `stock = 0` before `stock < 10`; everything left over is in stock.',
      "SELECT title, stock, CASE WHEN ___ THEN 'Out of stock' WHEN ___ THEN 'Low' ELSE ___ END AS stock_status FROM books WHERE category_id IN (13, 15);",
    ],
    explanation: `The WHENs are checked from top to bottom, so \`stock < 10\` only sees books that weren't already caught by \`stock = 0\`. If you put \`stock < 10\` first, out-of-stock books would be labelled "Low".

*The Transaction Log* has exactly 10 copies, so a condition of \`stock <= 10\` would wrongly label it "Low".`,
    difficulty: 'easy',
    wrongAnswers: [
      "SELECT title, stock, CASE WHEN stock < 10 THEN 'Low' WHEN stock = 0 THEN 'Out of stock' ELSE 'In stock' END AS stock_status FROM books WHERE category_id IN (13, 15);",
      "SELECT title, stock, CASE WHEN stock = 0 THEN 'Out of stock' WHEN stock <= 10 THEN 'Low' ELSE 'In stock' END AS stock_status FROM books WHERE category_id IN (13, 15);",
      "SELECT title, stock, CASE WHEN stock = 0 THEN 'Out of stock' WHEN stock < 10 THEN 'Low' END AS stock_status FROM books WHERE category_id IN (13, 15);",
    ],
  },
];
