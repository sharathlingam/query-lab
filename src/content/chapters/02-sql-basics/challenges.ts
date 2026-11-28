import type { Exercise } from '../../types';

export const challenges: Exercise[] = [
  {
    id: 'c2-projection',
    title: 'Projection Challenge',
    prompt: `The company intranet is getting a staff directory page. For **every** employee, return these columns in this order:

1. \`name\`
2. \`title\` (their job title)
3. \`department\`
4. \`hire_date\`

Salaries are confidential and must **not** appear in the result.`,
    dataset: 'bookstore',
    solution: 'SELECT name, title, department, hire_date\nFROM employees;',
    check: { kind: 'result' },
    hints: [
      'Open the Schema panel and find the table that holds staff and their job details.',
      'This is a projection: list exactly the four columns you need, in the requested order, and nothing else.',
      'SELECT name, ___, ___, hire_date FROM ___;',
    ],
    explanation:
      'Choosing columns explicitly is the whole point here: `SELECT *` would leak `salary` (and `manager_id`) onto a page every employee can see. A named column list also keeps the page working if HR adds columns to `employees` later.',
    difficulty: 'easy',
    wrongAnswers: [
      'SELECT * FROM employees;',
      'SELECT name, department, title, hire_date FROM employees;',
      'SELECT name, title, department, salary FROM employees;',
      'SELECT name, title, department FROM employees;',
    ],
  },
  {
    id: 'c2-select-expression',
    title: 'Select Expression',
    prompt: `Everything in the shop is **20% off** this weekend. For the sale signs, return one row per book with these columns, **named exactly** as shown:

| Column | Contents |
|---|---|
| \`title\` | the book's title |
| \`original_price\` | the current \`price\` |
| \`sale_price\` | price × 0.8, **rounded to 2 decimal places** |
| \`you_save\` | original price minus sale price, **rounded to 2 decimal places** |

For example, a 14.99 book has a \`sale_price\` of 11.99 and \`you_save\` of 3.`,
    dataset: 'bookstore',
    solution: `SELECT title,
       price AS original_price,
       ROUND(price * 0.8, 2) AS sale_price,
       ROUND(price - ROUND(price * 0.8, 2), 2) AS you_save
FROM books;`,
    check: { kind: 'result', checkColumnNames: true },
    hints: [
      'Every column except `title` is either renamed or calculated, so each one needs an alias with AS.',
      'Compute the sale price with `ROUND(price * 0.8, 2)`. The saving is the price minus that rounded sale price, rounded again.',
      'SELECT title, price AS ___, ROUND(price * 0.8, 2) AS ___, ROUND(price - ___, 2) AS you_save FROM books;',
    ],
    explanation:
      "Each computed column is evaluated per row and named with AS. Rounding matters: unrounded, 14.99 × 0.8 is 11.992, which a sign can't show. Subtracting the *rounded* sale price keeps the two numbers consistent — `ROUND(price * 0.2, 2)` happens to give the same savings here, because every price has exactly two decimals.",
    difficulty: 'medium',
    wrongAnswers: [
      'SELECT title, price AS original_price, price * 0.8 AS sale_price, price * 0.2 AS you_save FROM books;',
      'SELECT title, price, ROUND(price * 0.8, 2), ROUND(price * 0.2, 2) FROM books;',
      'SELECT title, price AS original_price, ROUND(price * 0.2, 2) AS sale_price, ROUND(price * 0.8, 2) AS you_save FROM books;',
      'SELECT title, price AS original_price, ROUND(price * 0.8) AS sale_price, ROUND(price * 0.2) AS you_save FROM books;',
    ],
  },
  {
    id: 'c2-select-unique',
    title: 'Select Unique',
    prompt: `The shipping team is setting up delivery zones and needs every place we deliver to. Return each distinct combination of customer \`country\` and \`city\` (country first) **once**.

Leave out customers whose city is unknown — the team will contact them separately.`,
    dataset: 'bookstore',
    solution: 'SELECT DISTINCT country, city\nFROM customers\nWHERE city IS NOT NULL;',
    check: { kind: 'result' },
    hints: [
      'Many customers share a city. You want each (country, city) pair once, not once per customer.',
      'DISTINCT applies to all the selected columns together. To drop the unknown cities, test for NULL in WHERE — with IS, not `=`.',
      'SELECT DISTINCT country, city FROM customers WHERE city ___ ___;',
    ],
    explanation:
      'DISTINCT removes duplicate (country, city) pairs, leaving 16 delivery zones. Without the WHERE clause you get 19 rows: DISTINCT treats NULLs as equal to each other, so each of the three countries with an unknown-city customer contributes one `(country, NULL)` row. `city <> NULL` would return nothing at all, because comparing with NULL is never TRUE.',
    difficulty: 'easy',
    wrongAnswers: [
      'SELECT DISTINCT country, city FROM customers;',
      'SELECT country, city FROM customers WHERE city IS NOT NULL;',
      'SELECT DISTINCT city FROM customers WHERE city IS NOT NULL;',
      'SELECT DISTINCT country, city FROM customers WHERE city <> NULL;',
    ],
  },
  {
    id: 'c2-logical-operators',
    title: 'Logical Operators',
    prompt: `The book club is choosing its next read. A book is a candidate if it meets **all** of these rules:

1. It is in Mystery (\`category_id\` 5), Fantasy (7) or Romance (8).
2. Its price is from **$9.99 to $16.99, both ends included**.
3. Its title does **not** start with \`The \` — the club voted for a break from "The ..." titles.
4. It has **fewer than 400 pages** — but books whose page count is unknown (NULL) **stay on the list** so someone can check them by hand.

Return \`id\`, \`title\`, \`price\` and \`pages\` for every candidate.`,
    dataset: 'bookstore',
    solution: `SELECT id, title, price, pages
FROM books
WHERE category_id IN (5, 7, 8)
  AND price BETWEEN 9.99 AND 16.99
  AND title NOT LIKE 'The %'
  AND (pages < 400 OR pages IS NULL);`,
    check: { kind: 'result' },
    hints: [
      'Turn each rule into one condition and join them with AND. Rule 4 is two conditions joined with OR.',
      'Use `IN (...)` for the categories, `BETWEEN` (inclusive) for the price, `NOT LIKE` for the title, and `IS NULL` for the unknown page counts. Parenthesise the OR.',
      "SELECT id, title, price, pages FROM books WHERE category_id IN (___) AND price BETWEEN ___ AND ___ AND title NOT LIKE '___' AND (pages < 400 OR ___);",
    ],
    explanation:
      "Six books qualify. Three details decide the answer: BETWEEN includes both ends, so the two 9.99 Romance books count; *Midnight at Wren Hall* has unknown pages, and `pages < 400` alone is unknown (not TRUE) for it, so only `OR pages IS NULL` keeps it; and the parentheses around that OR matter — without them, AND binds first and every book with unknown pages sneaks in regardless of category or price.",
    difficulty: 'medium',
    wrongAnswers: [
      "SELECT id, title, price, pages FROM books WHERE category_id IN (5, 7, 8) AND price BETWEEN 9.99 AND 16.99 AND title NOT LIKE 'The %' AND pages < 400;",
      "SELECT id, title, price, pages FROM books WHERE category_id IN (5, 7, 8) AND price BETWEEN 9.99 AND 16.99 AND title NOT LIKE 'The %' AND pages < 400 OR pages IS NULL;",
      "SELECT id, title, price, pages FROM books WHERE category_id IN (5, 7, 8) AND price > 9.99 AND price < 16.99 AND title NOT LIKE 'The %' AND (pages < 400 OR pages IS NULL);",
      "SELECT id, title, price, pages FROM books WHERE category_id IN (5, 7, 8) AND price BETWEEN 9.99 AND 16.99 AND (pages < 400 OR pages IS NULL);",
    ],
  },
  {
    id: 'c2-sorting',
    title: 'Sorting Challenge',
    prompt: `Account managers want a printed customer directory. Return \`country\`, \`city\`, \`last_name\` and \`first_name\` for **every** customer, sorted:

1. by \`country\` A→Z;
2. then by \`city\` A→Z, with customers whose city is **unknown (NULL) at the end** of their country's section;
3. then by \`last_name\` A→Z;
4. then by \`first_name\` A→Z.`,
    dataset: 'bookstore',
    solution: 'SELECT country, city, last_name, first_name\nFROM customers\nORDER BY country, city NULLS LAST, last_name, first_name;',
    check: { kind: 'result', ordered: true },
    hints: [
      'This is one ORDER BY with four sort keys, in the order the task lists them.',
      'By default SQLite puts NULLs first in ascending order. Add `NULLS LAST` to the city key only.',
      'SELECT country, city, last_name, first_name FROM customers ORDER BY country, city ___ ___, ___, ___;',
    ],
    explanation:
      'Later keys only break ties in earlier ones, so the directory is grouped by country, then city, then surname. Germany, India and the USA each have a customer with no city; `NULLS LAST` moves them to the end of their country instead of the front. In PostgreSQL that would already be the default — another reason to state NULL placement explicitly.',
    difficulty: 'medium',
    wrongAnswers: [
      'SELECT country, city, last_name, first_name FROM customers ORDER BY country, city, last_name, first_name;',
      'SELECT country, city, last_name, first_name FROM customers ORDER BY country, city NULLS LAST, first_name, last_name;',
      'SELECT country, city, last_name, first_name FROM customers ORDER BY city NULLS LAST, country, last_name, first_name;',
      'SELECT country, city, last_name, first_name FROM customers ORDER BY country DESC, city NULLS LAST, last_name, first_name;',
    ],
  },
  {
    id: 'c2-sorting-and-limiting',
    title: 'Sorting and Limiting',
    prompt: `The website's **New releases** section shows books that are **in stock** (stock above 0), newest \`published_date\` first, with ties broken by \`title\` A→Z. It shows **5 books per page**.

A visitor clicks through to **page 2**. Return the \`title\` and \`published_date\` of the books on that page, in display order.`,
    dataset: 'bookstore',
    solution: 'SELECT title, published_date\nFROM books\nWHERE stock > 0\nORDER BY published_date DESC, title\nLIMIT 5 OFFSET 5;',
    check: { kind: 'result', ordered: true },
    hints: [
      'Filter first (in stock), then sort (newest first, title as tie-breaker), then take the right slice of rows.',
      'Dates stored as `YYYY-MM-DD` text sort correctly, so `ORDER BY published_date DESC` gives newest first. Page p of size s is `LIMIT s OFFSET (p - 1) * s`.',
      'SELECT title, published_date FROM books WHERE ___ ORDER BY published_date DESC, title LIMIT 5 OFFSET ___;',
    ],
    explanation:
      'Logical order does the work: WHERE removes the out-of-stock books, ORDER BY sorts what remains, and LIMIT/OFFSET slice out rows 6–10. Forget the stock filter and *Shipping Web Apps* (newest, but out of stock) shifts every page by one. `OFFSET 10` is page 3, not page 2.',
    difficulty: 'medium',
    wrongAnswers: [
      'SELECT title, published_date FROM books WHERE stock > 0 ORDER BY published_date DESC, title LIMIT 5 OFFSET 10;',
      'SELECT title, published_date FROM books ORDER BY published_date DESC, title LIMIT 5 OFFSET 5;',
      'SELECT title, published_date FROM books WHERE stock > 0 ORDER BY published_date, title LIMIT 5 OFFSET 5;',
      'SELECT title, published_date FROM books WHERE stock > 0 ORDER BY published_date DESC, title LIMIT 10;',
    ],
  },
  {
    id: 'c2-sorting-and-filtering',
    title: 'Sorting and Filtering',
    prompt: `Purchasing is planning this week's restock order. A book needs restocking if it has **fewer than 10** copies in stock **and** has a known publisher — self-published books (\`publisher_id\` is NULL) are reordered by hand and must be left out.

For each such book, return:

1. \`title\`
2. \`stock\`
3. \`price\`
4. \`reorder_cost\`: the cost of buying enough copies to bring stock up to **20**, i.e. (20 − stock) × price, **rounded to 2 decimal places**

Sort by \`reorder_cost\`, **highest first**, breaking ties by \`title\` A→Z, and return only the **top 10** rows.`,
    dataset: 'bookstore',
    solution: `SELECT title,
       stock,
       price,
       ROUND((20 - stock) * price, 2) AS reorder_cost
FROM books
WHERE stock < 10
  AND publisher_id IS NOT NULL
ORDER BY reorder_cost DESC, title
LIMIT 10;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Work in logical order: which rows (WHERE), which columns and calculation (SELECT), what order (ORDER BY), how many (LIMIT).',
      'The filter has two conditions joined with AND; test the publisher with `IS NOT NULL`. Wrap `20 - stock` in parentheses before multiplying, and you can sort by the alias.',
      'SELECT title, stock, price, ROUND((20 - stock) * price, 2) AS reorder_cost FROM books WHERE stock < ___ AND publisher_id ___ ORDER BY ___ DESC, title LIMIT ___;',
    ],
    explanation:
      "Every clause matters. Without `publisher_id IS NOT NULL`, the self-published *Voice of the Valley* enters the top 10; `stock <= 10` would let *The Transaction Log* (exactly 10 copies) in. `20 - stock * price` computes 20 minus the inventory value, because `*` binds tighter than `-` — the parentheses are essential. Sorting by the alias works because ORDER BY runs after SELECT.",
    difficulty: 'hard',
    wrongAnswers: [
      'SELECT title, stock, price, ROUND((20 - stock) * price, 2) AS reorder_cost FROM books WHERE stock < 10 ORDER BY reorder_cost DESC, title LIMIT 10;',
      'SELECT title, stock, price, ROUND((20 - stock) * price, 2) AS reorder_cost FROM books WHERE stock <= 10 AND publisher_id IS NOT NULL ORDER BY reorder_cost DESC, title LIMIT 10;',
      'SELECT title, stock, price, ROUND(20 - stock * price, 2) AS reorder_cost FROM books WHERE stock < 10 AND publisher_id IS NOT NULL ORDER BY reorder_cost DESC, title LIMIT 10;',
      'SELECT title, stock, price, ROUND((20 - stock) * price, 2) AS reorder_cost FROM books WHERE stock < 10 AND publisher_id <> NULL ORDER BY reorder_cost DESC, title LIMIT 10;',
      'SELECT title, stock, price, ROUND((20 - stock) * price, 2) AS reorder_cost FROM books WHERE stock < 10 AND publisher_id IS NOT NULL ORDER BY reorder_cost, title LIMIT 10;',
    ],
  },
];
