import type { QuizQuestion } from '../../types';

export const quiz: QuizQuestion[] = [
  {
    id: 'q1',
    prompt: 'A reporting script runs `SELECT * FROM customers` and reads the email from the **fourth** column of each row. Why is naming the columns a better choice?',
    options: [
      '`SELECT *` is slower to type but returns rows in a more reliable order',
      'If a column is added to or reordered in `customers`, `SELECT *` changes the result\'s shape and the script can read the wrong column',
      '`SELECT *` cannot return NULL values',
      'Named columns are required whenever a table has a primary key',
    ],
    answer: 1,
    explanation:
      '`SELECT *` returns whatever columns the table has *today*, in table order. Add or reorder a column and position 4 is no longer `email`. A named column list fixes the result\'s shape, fetches only what you need and documents the dependency. Row order has nothing to do with it — only ORDER BY controls that.',
  },
  {
    id: 'q2',
    prompt: 'What does this query return?\n\n```sql\nSELECT title price\nFROM books;\n```',
    options: [
      'A syntax error, because there is no comma between the columns',
      'Two columns, `title` and `price`',
      'One column named `price` that contains the book titles',
      'One column named `title` that contains the prices',
    ],
    answer: 2,
    explanation:
      'AS is optional, so `title price` means "`title`, aliased as `price`". The query runs without error and returns one column — named `price`, full of titles. That\'s why a missing comma is such a sneaky bug, and why many teams always write AS explicitly.',
  },
  {
    id: 'q3',
    prompt: 'In SQLite, what does this return?\n\n```sql\nSELECT 7 / 2 AS a, 7 / 2.0 AS b, 7 % 2 AS c;\n```',
    options: ['`3.5 | 3.5 | 1`', '`3 | 3.5 | 1`', '`4 | 3.5 | 1`', '`3 | 3 | 0`'],
    answer: 1,
    explanation:
      'When both operands are integers, `/` performs integer division and drops the fraction (it truncates; it does not round up to 4). Making either side real, as in `7 / 2.0`, gives 3.5. `%` is the remainder: 7 = 2 × 3 + 1. MySQL and Oracle would return 3.5 for `7 / 2`, which is exactly why this trap catches people.',
  },
  {
    id: 'q4',
    prompt:
      "Table `t` has a single column `city` with five rows: `'Paris'`, `'Paris'`, `NULL`, `NULL`, `'Rome'`. How many rows does this return?\n\n```sql\nSELECT DISTINCT city FROM t;\n```",
    options: ['2', '3', '4', '5'],
    answer: 1,
    explanation:
      "DISTINCT keeps one `Paris`, one `Rome` and — although `NULL = NULL` is not TRUE in a comparison — it treats all NULLs as duplicates of each other, so they collapse into a single NULL row. Three rows. Answering 2 forgets that NULL still appears in the result; answering 4 assumes each NULL is kept separately.",
  },
  {
    id: 'q5',
    prompt:
      'You want Mystery (5) or Fantasy (7) books priced under $15. What is wrong with this query?\n\n```sql\nSELECT title, price\nFROM books\nWHERE category_id = 5 OR category_id = 7 AND price < 15;\n```',
    options: [
      'Nothing — conditions are evaluated left to right',
      'It returns every Mystery book regardless of price, because AND is evaluated before OR',
      'It returns no rows, because a book cannot be in two categories',
      'It is a syntax error: OR and AND cannot be mixed without parentheses',
    ],
    answer: 1,
    explanation:
      'AND binds tighter than OR, so the condition means `category_id = 5 OR (category_id = 7 AND price < 15)`. Every Mystery book passes the first part, expensive or not. The fix is `(category_id = 5 OR category_id = 7) AND price < 15`, or `category_id IN (5, 7) AND price < 15`. Mixing AND and OR is legal — that\'s what makes the bug silent.',
  },
  {
    id: 'q6',
    prompt:
      'Which statements about ORDER BY are true? *(Select all that apply.)*',
    options: [
      'Without ORDER BY, the database is free to return rows in any order',
      '`ORDER BY price, title DESC` sorts both price and title in descending order',
      'ORDER BY can use a column alias defined in the SELECT list, because ORDER BY is evaluated after SELECT',
      'Adding a unique column such as `id` as the last sort key makes the order fully deterministic',
    ],
    answer: [0, 2, 3],
    explanation:
      'Tables are unordered sets, so only ORDER BY guarantees an order. Logically, ORDER BY runs after SELECT, which is why aliases work there (and, in standard SQL, not in WHERE). A unique final key leaves no ties. The second statement is false: each sort key has its own direction, so that query sorts price ascending and only title descending.',
  },
  {
    id: 'q7',
    prompt: 'A results page shows 20 orders per page, newest first. Which query reliably returns **page 4**?',
    options: [
      '`SELECT * FROM orders LIMIT 20 OFFSET 60;`',
      '`SELECT * FROM orders ORDER BY order_date DESC, id DESC LIMIT 20 OFFSET 80;`',
      '`SELECT * FROM orders ORDER BY order_date DESC, id DESC LIMIT 20 OFFSET 60;`',
      '`SELECT * FROM orders ORDER BY order_date DESC LIMIT 80 OFFSET 60;`',
    ],
    answer: 2,
    explanation:
      'Page p of size s skips (p − 1) × s rows: (4 − 1) × 20 = 60. The sort includes `id` as a tie-breaker, because many orders share a date and ties could otherwise shuffle between pages. Without ORDER BY the "pages" are arbitrary; OFFSET 80 is page 5; and LIMIT 80 returns four pages\' worth of rows.',
  },
  {
    id: 'q8',
    prompt:
      'Which WHERE clauses return exactly the customers whose `phone` is missing (NULL)? *(Select all that apply.)*',
    options: ['`WHERE phone IS NULL`', '`WHERE phone = NULL`', "`WHERE phone = ''`", '`WHERE NOT (phone IS NOT NULL)`'],
    answer: [0, 3],
    explanation:
      "`IS NULL` is the test for a missing value, and `NOT (phone IS NOT NULL)` is the same test written backwards. `phone = NULL` is never TRUE — any comparison with NULL is unknown, and WHERE keeps only TRUE rows — so it returns nothing. `''` is an empty string, a real value that is not NULL (except in Oracle, which treats `''` as NULL).",
  },
];
