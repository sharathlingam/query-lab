import type { Exercise } from '../../types';

export const exercises: Exercise[] = [
  {
    id: 'c2-book-catalogue',
    title: 'Printed price list',
    prompt: 'The shop is printing a price list. Return the `title`, `price` and `stock` of **every** book, in that column order.',
    dataset: 'bookstore',
    solution: 'SELECT title, price, stock\nFROM books;',
    check: { kind: 'result' },
    hints: [
      'All three columns live in the `books` table, and you want every row — no filtering.',
      'Name the columns after SELECT, separated by commas, in the order the task asks for.',
      'SELECT title, ___, ___ FROM books;',
    ],
    explanation:
      'Naming the columns gives you exactly the shape the task asks for: three columns, in a fixed order. `SELECT *` would also return `id`, `author_id`, `pages` and the rest — and would change shape if anyone added a column to `books` later.',
    difficulty: 'easy',
    wrongAnswers: ['SELECT * FROM books;', 'SELECT title, stock, price FROM books;', 'SELECT title, price, stock FROM books LIMIT 10;'],
  },
  {
    id: 'c2-price-labels',
    title: 'Feed for a partner site',
    prompt: `A partner site imports our catalogue and expects these exact column names, in this order:

1. \`book\` — the book's title
2. \`list_price\` — its price
3. \`currency\` — the text \`USD\` on every row

Return one row per book.`,
    dataset: 'bookstore',
    solution: "SELECT title AS book,\n       price AS list_price,\n       'USD' AS currency\nFROM books;",
    check: { kind: 'result', checkColumnNames: true },
    hints: [
      'Two columns come from `books` under new names; the third is a constant that is the same on every row.',
      "Rename with `column AS new_name`. A constant is just a value in single quotes, and it can have an alias too: `'USD' AS currency`.",
      "SELECT title AS ___, price AS ___, 'USD' AS ___ FROM books;",
    ],
    explanation:
      "Aliases only rename the result columns — the `books` table is unchanged. The constant `'USD'` is repeated on every row; without its alias, the column would be named `'USD'`. Text values use single quotes, so `'USD'` is a value while `currency` is a name.",
    difficulty: 'easy',
    wrongAnswers: [
      "SELECT title, price, 'USD' FROM books;",
      "SELECT title AS book, price AS list_price, 'usd' AS currency FROM books;",
      'SELECT title AS book, price AS list_price FROM books;',
      "SELECT title AS book, price AS price, 'USD' AS currency FROM books;",
    ],
  },
  {
    id: 'c2-shelf-share',
    title: 'How full is the shelf?',
    prompt: `Each shelf in the shop holds 60 copies. For every book, return:

1. \`title\`
2. \`stock\`
3. the percentage of a shelf its stock fills — stock × 100 ÷ 60 — **rounded to 1 decimal place**

For example, a book with 52 copies fills **86.7**% of a shelf.`,
    dataset: 'bookstore',
    solution: 'SELECT title,\n       stock,\n       ROUND(stock * 100.0 / 60, 1) AS shelf_pct\nFROM books;',
    check: { kind: 'result' },
    hints: [
      '`stock` and `60` are both integers. What does integer ÷ integer give you in SQLite?',
      'Make one operand a real number (for example `100.0`) so the division keeps its decimals, then wrap the whole calculation in `ROUND(..., 1)`.',
      'SELECT title, stock, ROUND(stock * ___ / 60, ___) AS shelf_pct FROM books;',
    ],
    explanation:
      '`stock * 100.0` is a real number, so dividing it by 60 keeps the fraction. Two tempting versions go wrong: `stock / 60 * 100` divides first and gets `0` for every book with fewer than 60 copies, and `stock * 100 / 60` stays in integers and truncates 86.67 to `86`. Writing `100.0` (or multiplying by `1.0`) is the usual fix.',
    difficulty: 'easy',
    wrongAnswers: [
      'SELECT title, stock, ROUND(stock / 60 * 100, 1) FROM books;',
      'SELECT title, stock, ROUND(stock * 100 / 60, 1) FROM books;',
      'SELECT title, stock, stock * 100.0 / 60 FROM books;',
    ],
  },
  {
    id: 'c2-full-name',
    title: 'Full names',
    prompt:
      'For every customer, return two columns: their full name — first name, a single space, then last name (e.g. `Sara Brown`) — and their `country`.',
    dataset: 'bookstore',
    solution: "SELECT first_name || ' ' || last_name AS full_name,\n       country\nFROM customers;",
    check: { kind: 'result' },
    hints: [
      'You need to glue three pieces of text together into one column: the first name, a space, the last name.',
      "SQLite's concatenation operator is `||`. The space is a text value: `' '`.",
      "SELECT first_name || ___ || last_name AS full_name, ___ FROM customers;",
    ],
    explanation:
      "`||` joins text, and `' '` supplies the space between the names. Coming from SQL Server, people often try `first_name + ' ' + last_name` — in SQLite, `+` always means arithmetic, so that expression returns `0`. MySQL users would write `CONCAT(first_name, ' ', last_name)`.",
    difficulty: 'easy',
    wrongAnswers: [
      'SELECT first_name || last_name, country FROM customers;',
      "SELECT first_name + ' ' + last_name, country FROM customers;",
      "SELECT last_name || ' ' || first_name, country FROM customers;",
      'SELECT first_name, last_name, country FROM customers;',
    ],
  },
  {
    id: 'c2-publisher-countries',
    title: 'Where are our publishers?',
    prompt: 'Which countries are our publishers based in? Return each `country` from the `publishers` table **exactly once**.',
    dataset: 'bookstore',
    solution: 'SELECT DISTINCT country\nFROM publishers;',
    check: { kind: 'result' },
    hints: [
      'Try `SELECT country FROM publishers` first — some countries appear more than once.',
      'One keyword placed right after SELECT removes duplicate rows.',
      'SELECT ___ country FROM publishers;',
    ],
    explanation:
      'Eight publishers, but only six different countries: the USA and the UK each have two. `DISTINCT` keeps one copy of each duplicate row.',
    difficulty: 'easy',
    wrongAnswers: ['SELECT country FROM publishers;', 'SELECT DISTINCT country FROM customers;', 'SELECT DISTINCT country FROM authors;'],
  },
  {
    id: 'c2-department-roles',
    title: 'Job titles by department',
    prompt:
      'HR wants to see which job titles are used in each department. From `employees`, return every **distinct combination** of `department` and `title` (department first), with no duplicate rows.',
    dataset: 'bookstore',
    solution: 'SELECT DISTINCT department, title\nFROM employees;',
    check: { kind: 'result' },
    hints: [
      'Several employees share the same job in the same department — for example, four Sales Associates in Sales.',
      'DISTINCT applies to the whole row, so listing both columns after it gives unique pairs.',
      'SELECT DISTINCT ___, ___ FROM employees;',
    ],
    explanation:
      "Fifteen employees collapse into ten unique (department, title) pairs. DISTINCT compares *all* selected columns, so `SELECT DISTINCT department` alone would give just four rows and lose the job titles.",
    difficulty: 'easy',
    wrongAnswers: [
      'SELECT department, title FROM employees;',
      'SELECT DISTINCT department FROM employees;',
      'SELECT DISTINCT title, department FROM employees;',
    ],
  },
  {
    id: 'c2-low-stock-shortlist',
    title: 'Low-stock shortlist',
    prompt: `Fantasy (\`category_id\` 7) and Romance (\`category_id\` 8) titles sell fast. Find the books in **either** of those two categories that have **fewer than 20** copies in stock.

Return \`title\`, \`category_id\` and \`stock\`.`,
    dataset: 'bookstore',
    solution: 'SELECT title, category_id, stock\nFROM books\nWHERE (category_id = 7 OR category_id = 8)\n  AND stock < 20;',
    check: { kind: 'result' },
    hints: [
      'There are two conditions: the category must be 7 or 8, and the stock must be under 20.',
      'AND binds tighter than OR. Group the category test with parentheses — or use `IN (7, 8)`.',
      'SELECT title, category_id, stock FROM books WHERE (___ OR ___) AND stock < 20;',
    ],
    explanation:
      'Without parentheses, `category_id = 7 OR category_id = 8 AND stock < 20` means "every Fantasy book, plus low-stock Romance" — because AND is evaluated before OR. `WHERE category_id IN (7, 8) AND stock < 20` is an equally correct and arguably clearer way to write it.',
    difficulty: 'medium',
    wrongAnswers: [
      'SELECT title, category_id, stock FROM books WHERE category_id = 7 OR category_id = 8 AND stock < 20;',
      'SELECT title, category_id, stock FROM books WHERE category_id = 7 AND category_id = 8 AND stock < 20;',
      'SELECT title, category_id, stock FROM books WHERE category_id IN (7, 8) AND stock > 20;',
    ],
  },
  {
    id: 'c2-data-titles',
    title: 'Search for "data"',
    prompt:
      'A customer types **data** into the catalogue search box. Return the `title` and `price` of every book whose title contains "data" **anywhere**, in any capitalisation.',
    dataset: 'bookstore',
    solution: "SELECT title, price\nFROM books\nWHERE title LIKE '%data%';",
    check: { kind: 'result' },
    hints: [
      'An exact `=` match won\'t work: "data" is only part of each title.',
      'Use LIKE with the `%` wildcard on both sides. In SQLite, LIKE ignores the case of ASCII letters.',
      "SELECT title, price FROM books WHERE title LIKE '___';",
    ],
    explanation:
      "`'%data%'` means \"anything, then data, then anything\", so it matches the word at the start, middle or end of a title — and SQLite's LIKE matches *Data* too. `GLOB '*data*'` would find nothing, because GLOB is case-sensitive.",
    difficulty: 'easy',
    wrongAnswers: [
      "SELECT title, price FROM books WHERE title LIKE 'Data%';",
      "SELECT title, price FROM books WHERE title GLOB '*data*';",
      "SELECT title, price FROM books WHERE title = 'data';",
      "SELECT title, price FROM books WHERE title LIKE '%Data';",
    ],
  },
  {
    id: 'c2-price-ranking',
    title: 'Most expensive first',
    prompt:
      'Rank every book by price, **most expensive first**. Books with the same price should be listed **alphabetically by title**. Return `title` and `price`.',
    dataset: 'bookstore',
    solution: 'SELECT title, price\nFROM books\nORDER BY price DESC, title;',
    check: { kind: 'result', ordered: true },
    hints: [
      'This needs two sort keys: price first, then title for books that cost the same.',
      'Each key has its own direction. Price should be descending; title ascending (the default).',
      'SELECT title, price FROM books ORDER BY price ___, ___;',
    ],
    explanation:
      '`ORDER BY price DESC, title` sorts by price from high to low, and only when two books tie on price does `title` decide. Without the second key, the three books at 49.99 (and the other ties) could come back in any order — and `ORDER BY price, title DESC` would make price *ascending*, because DESC applies only to the key it follows.',
    difficulty: 'easy',
    wrongAnswers: [
      'SELECT title, price FROM books ORDER BY price DESC;',
      'SELECT title, price FROM books ORDER BY price, title;',
      'SELECT title, price FROM books ORDER BY price DESC, title DESC;',
      'SELECT title, price FROM books ORDER BY title, price DESC;',
    ],
  },
  {
    id: 'c2-shortest-reads',
    title: 'Quick reads',
    prompt: `For a "quick reads" display, list every book from the **fewest pages to the most**.

- Books whose page count is unknown (\`pages\` is NULL) go at the **end** of the list.
- Books with the same number of pages are ordered by \`title\` (A→Z).

Return \`title\` and \`pages\`.`,
    dataset: 'bookstore',
    solution: 'SELECT title, pages\nFROM books\nORDER BY pages NULLS LAST, title;',
    check: { kind: 'result', ordered: true },
    hints: [
      'Run `SELECT title, pages FROM books ORDER BY pages` and look at where the NULLs end up.',
      'SQLite puts NULLs first in ascending order. You can move them with `NULLS LAST` right after the sort key.',
      'SELECT title, pages FROM books ORDER BY pages ___ ___, title;',
    ],
    explanation:
      'SQLite treats NULL as smaller than any number, so a plain `ORDER BY pages` puts the five unknown books first. `NULLS LAST` moves them to the end, and `title` gives a fixed order for ties — both among books with equal page counts (two books have 412 pages) and among the unknowns. In MySQL or SQL Server, which lack `NULLS LAST`, you would write `ORDER BY pages IS NULL, pages, title`.',
    difficulty: 'medium',
    wrongAnswers: [
      'SELECT title, pages FROM books ORDER BY pages, title;',
      'SELECT title, pages FROM books ORDER BY pages DESC NULLS LAST, title;',
      'SELECT title, pages FROM books ORDER BY pages NULLS LAST;',
    ],
  },
  {
    id: 'c2-top-stock',
    title: 'Best-stocked five',
    prompt:
      'Which **five** books have the most copies in stock? Sort by `stock` (highest first), break ties **alphabetically by title**, and return only the first five rows. Return `title` and `stock`.',
    dataset: 'bookstore',
    solution: 'SELECT title, stock\nFROM books\nORDER BY stock DESC, title\nLIMIT 5;',
    check: { kind: 'result', ordered: true },
    hints: [
      'A top-N query is "sort, then keep the first N".',
      'Sort with `ORDER BY stock DESC, title`, then cap the result with LIMIT.',
      'SELECT title, stock FROM books ORDER BY ___ DESC, ___ LIMIT ___;',
    ],
    explanation:
      'Three books have 53 copies, but only two fit in the top five — the title tie-breaker decides which. Without it, the database could pick any two of the three, and the "top five" could change from one run to the next. LIMIT without ORDER BY would just return the first five rows the database happened to read.',
    difficulty: 'medium',
    wrongAnswers: [
      'SELECT title, stock FROM books LIMIT 5;',
      'SELECT title, stock FROM books ORDER BY stock LIMIT 5;',
      'SELECT title, stock FROM books ORDER BY stock DESC LIMIT 5;',
      'SELECT title, stock FROM books ORDER BY stock DESC, title;',
    ],
  },
  {
    id: 'c2-catalogue-page',
    title: 'Page three of the catalogue',
    prompt:
      'The online catalogue lists books alphabetically by `title` (ties broken by `id`), **8 books per page**. Return what page **3** shows: the `id`, `title` and `price` of those books, in catalogue order.',
    dataset: 'bookstore',
    solution: 'SELECT id, title, price\nFROM books\nORDER BY title, id\nLIMIT 8 OFFSET 16;',
    check: { kind: 'result', ordered: true },
    hints: [
      'Pages 1 and 2 have already shown 16 books. Page 3 starts with the 17th.',
      'For page p of size s: `LIMIT s OFFSET (p - 1) * s`.',
      'SELECT id, title, price FROM books ORDER BY title, id LIMIT 8 OFFSET ___;',
    ],
    explanation:
      'Page 3 skips (3 − 1) × 8 = 16 rows, then returns the next 8. The most common slip is `OFFSET 24` (page × size), which actually shows page 4. Because the order is total (`title, id`), every book lands on exactly one page.',
    difficulty: 'medium',
    wrongAnswers: [
      'SELECT id, title, price FROM books ORDER BY title, id LIMIT 8 OFFSET 24;',
      'SELECT id, title, price FROM books ORDER BY title, id LIMIT 8 OFFSET 3;',
      'SELECT id, title, price FROM books ORDER BY title, id LIMIT 8 OFFSET 8;',
      'SELECT id, title, price FROM books ORDER BY title, id LIMIT 24;',
    ],
  },
  {
    id: 'c2-self-published',
    title: 'Self-published books',
    prompt: 'Self-published books have no publisher: their `publisher_id` is NULL. Return the `title` and `price` of every self-published book.',
    dataset: 'bookstore',
    solution: 'SELECT title, price\nFROM books\nWHERE publisher_id IS NULL;',
    check: { kind: 'result' },
    hints: [
      'Try `WHERE publisher_id = NULL` and see how many rows you get. Why?',
      'Comparing with `=` to NULL is never TRUE. SQL has a dedicated operator for testing missing values.',
      'SELECT title, price FROM books WHERE publisher_id ___ ___;',
    ],
    explanation:
      '`publisher_id = NULL` evaluates to unknown for every row, so WHERE keeps nothing. `IS NULL` asks "is this value missing?" and always answers TRUE or FALSE. Here NULL means "not applicable" (there is no publisher), not "unknown" — worth noting in a comment wherever it matters.',
    difficulty: 'easy',
    wrongAnswers: [
      'SELECT title, price FROM books WHERE publisher_id = NULL;',
      'SELECT title, price FROM books WHERE publisher_id = 0;',
      'SELECT title, price FROM books WHERE publisher_id IS NOT NULL;',
      "SELECT title, price FROM books WHERE publisher_id = 'NULL';",
    ],
  },
  {
    id: 'c2-contact-fallback',
    title: 'One way to reach everyone',
    prompt: `Customer service needs one way to contact each customer. Return \`first_name\`, \`last_name\` and a third column holding:

- the customer's \`email\`, if they have one;
- otherwise their \`phone\`;
- otherwise the text \`no contact\`.

Include all 50 customers.`,
    dataset: 'bookstore',
    solution: "SELECT first_name,\n       last_name,\n       COALESCE(email, phone, 'no contact') AS contact\nFROM customers;",
    check: { kind: 'result' },
    hints: [
      'You need a function that tries several values in turn and returns the first one that is not NULL.',
      'COALESCE takes any number of arguments and checks them left to right. The order of the arguments is the order of preference.',
      "SELECT first_name, last_name, COALESCE(___, ___, 'no contact') AS contact FROM customers;",
    ],
    explanation:
      "`COALESCE(email, phone, 'no contact')` returns the email when it exists, falls back to the phone, and only then to the text. Two customers have neither, so they get `no contact`. `IFNULL(email, phone)` handles only one fallback and leaves those two as NULL; swapping the arguments changes the preference to phone first.",
    difficulty: 'medium',
    wrongAnswers: [
      "SELECT first_name, last_name, COALESCE(phone, email, 'no contact') FROM customers;",
      'SELECT first_name, last_name, IFNULL(email, phone) FROM customers;',
      "SELECT first_name, last_name, COALESCE(email, 'no contact') FROM customers;",
      "SELECT first_name, last_name, COALESCE(email, phone, 'no contact') FROM customers WHERE email IS NOT NULL;",
    ],
  },
  {
    id: 'c2-finish-debugging',
    title: 'Finish the debugging',
    prompt: `A colleague was debugging the query in the editor and left it broken. It should return the \`title\` and \`stock\` of Children's books (\`category_id\` 4) with **fewer than 25** copies in stock.

Fix it: the query must run, return just those two columns, and apply **both** conditions. Keep the comments if you like.`,
    dataset: 'bookstore',
    starter: `/* Children's books (category 4) that are running low:
   fewer than 25 copies in stock. */
SELECT
  title,
  stock,
  -- price
FROM books
WHERE category_id = 4
  -- AND stock < 25
;`,
    solution: `/* Children's books (category 4) that are running low:
   fewer than 25 copies in stock. */
SELECT
  title,
  stock
FROM books
WHERE category_id = 4
  AND stock < 25;`,
    check: { kind: 'result' },
    hints: [
      'Run the starter and read the error: it points at FROM. What comes just before FROM once the comment is removed?',
      'Commenting out `price` left a dangling comma after `stock`. Separately, the stock condition is still commented out.',
      'Remove the comma after `stock`, and delete the `--` in front of `AND stock < 25`.',
    ],
    explanation:
      'Two separate problems: the trailing comma left behind when `price` was commented out (a syntax error near FROM), and a filter that was switched off while debugging. With the leading-comma style (`, price`), commenting out the last column would not have broken the query.',
    difficulty: 'easy',
    wrongAnswers: [
      `SELECT
  title,
  stock
FROM books
WHERE category_id = 4
  -- AND stock < 25
;`,
      `SELECT
  title,
  stock,
  price
FROM books
WHERE category_id = 4
  AND stock < 25;`,
      `SELECT
  title,
  stock,
  -- price
FROM books
WHERE category_id = 4
  AND stock < 25;`,
      'SELECT title, stock FROM books WHERE category_id = 4 AND stock < 20;',
    ],
  },
];
