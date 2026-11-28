import type { QuizQuestion } from '../../types';

export const quiz: QuizQuestion[] = [
  {
    id: 'q1',
    prompt:
      'The `books` table has 60 rows spread over 12 categories. How many rows does this query return?\n\n```sql\nSELECT category_id, COUNT(*) OVER (PARTITION BY category_id) AS n\nFROM books;\n```',
    options: ['12', '60', '1', '720'],
    answer: 1,
    explanation:
      'A window function never removes rows: every one of the 60 books comes back, each carrying the count for its own category. Twelve rows is what `GROUP BY category_id` would return — PARTITION BY groups the *calculation*, not the output.',
  },
  {
    id: 'q2',
    prompt:
      "Given this table `scores`:\n\n| name | score |\n|---|---|\n| Ana | 90 |\n| Ben | 85 |\n| Cy | 85 |\n| Dee | 80 |\n\nWhat are `r` and `d` on Dee's row?\n\n```sql\nSELECT name,\n       RANK()       OVER (ORDER BY score DESC) AS r,\n       DENSE_RANK() OVER (ORDER BY score DESC) AS d\nFROM scores;\n```",
    options: ['r = 3, d = 3', 'r = 4, d = 3', 'r = 4, d = 4', 'r = 3, d = 4'],
    answer: 1,
    explanation:
      'Ben and Cy tie for second. RANK leaves a gap after a tie — three people scored higher than Dee, so she is 4th. DENSE_RANK never skips, so 80 is simply the third distinct score. Picking r = 3 is the common mix-up of the two functions.',
  },
  {
    id: 'q3',
    prompt:
      "What's wrong with this query?\n\n```sql\nSELECT title, price\nFROM books\nWHERE price > AVG(price) OVER (PARTITION BY category_id);\n```",
    options: [
      'Nothing — it returns books priced above their category average',
      'PARTITION BY cannot be used together with AVG',
      'Window functions are evaluated after WHERE, so they cannot be used in it; compute the average in a CTE and filter outside',
      'It needs a GROUP BY category_id',
    ],
    answer: 2,
    explanation:
      'WHERE filters rows before any window function exists, so SQLite rejects the query ("misuse of window function AVG()"). Put the window in a CTE (`... AVG(price) OVER (...) AS cat_avg`) and filter `WHERE price > cat_avg` in the outer query. Adding GROUP BY would collapse the books and still not allow the window in WHERE.',
  },
  {
    id: 'q4',
    prompt:
      "Table `sales`:\n\n| day | amount |\n|---|---|\n| 2024-01-01 | 10 |\n| 2024-01-02 | 5 |\n| 2024-01-02 | 7 |\n| 2024-01-03 | 1 |\n\nWhat does `running` show on **both** 2024-01-02 rows?\n\n```sql\nSELECT day, amount,\n       SUM(amount) OVER (ORDER BY day) AS running\nFROM sales;\n```",
    options: ['15 and 22', '22 and 22', '15 and 15', '23 and 23'],
    answer: 1,
    explanation:
      'With ORDER BY and no frame clause, the default frame is `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`. RANGE includes all *peers* — rows with the same `day` — so both 2 January rows see 10 + 5 + 7 = 22. You would only get 15 then 22 with a unique ORDER BY (e.g. a tie-breaker) or a ROWS frame.',
  },
  {
    id: 'q5',
    prompt:
      'This query was meant to show the most expensive title in each category next to every book, but each row just shows its own title. Why?\n\n```sql\nSELECT title, price,\n       LAST_VALUE(title) OVER (PARTITION BY category_id ORDER BY price) AS priciest\nFROM books;\n```',
    options: [
      'LAST_VALUE only works without PARTITION BY',
      'The default frame ends at the current row (and its peers), so the "last" row of the frame is usually the current row',
      'LAST_VALUE returns the last row in table order, not by price',
      'It needs ORDER BY price DESC instead of ASC',
    ],
    answer: 1,
    explanation:
      'With ORDER BY, the default frame stops at the current row, so LAST_VALUE sees nothing beyond it. Widen the frame with `ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING`, or flip it around: `FIRST_VALUE(title) OVER (PARTITION BY category_id ORDER BY price DESC)`. Switching to DESC on LAST_VALUE would make it return the current row\'s title just the same.',
  },
  {
    id: 'q6',
    prompt: 'Which of these statements are true? *(Select all that apply.)*',
    options: [
      'Window functions are evaluated after WHERE, GROUP BY and HAVING, and before the final ORDER BY and LIMIT',
      'The ORDER BY inside OVER (...) also sorts the rows of the final result',
      'One query can use several window functions, each with a different PARTITION BY',
      'LAG(x) returns NULL on the first row of a partition unless you give it a default, as in LAG(x, 1, 0)',
    ],
    answer: [0, 2, 3],
    explanation:
      'The ORDER BY inside OVER only controls how the window walks through the rows (for running totals, ranks, LAG...). The output order is still decided by the query\'s own ORDER BY, so you usually need both. The other three statements are all true.',
  },
  {
    id: 'q7',
    prompt:
      'Each row of `daily` is one day, with no missing days. Which frame gives a **7-day trailing** average — today and the six days before it?',
    options: [
      '`AVG(revenue) OVER (ORDER BY day ROWS BETWEEN 7 PRECEDING AND CURRENT ROW)`',
      '`AVG(revenue) OVER (ORDER BY day ROWS BETWEEN 6 PRECEDING AND CURRENT ROW)`',
      '`AVG(revenue) OVER (ORDER BY day ROWS BETWEEN 3 PRECEDING AND 3 FOLLOWING)`',
      '`AVG(revenue) OVER (ORDER BY day)`',
    ],
    answer: 1,
    explanation:
      '6 PRECEDING plus the current row is 7 rows. `7 PRECEDING` is an off-by-one that covers 8 days. `3 PRECEDING AND 3 FOLLOWING` is also 7 rows, but centred — it uses future days, so it is not trailing. The last option has the default frame, which is a running average since the first day.',
  },
  {
    id: 'q8',
    prompt:
      'You need **exactly one** cheapest book per category; if two books tie on price, the alphabetically first title wins. Which query does that reliably?',
    options: [
      '`SELECT category_id, title, MIN(price) FROM books GROUP BY category_id;`',
      '`WITH r AS (SELECT category_id, title, price, ROW_NUMBER() OVER (PARTITION BY category_id ORDER BY price, title) AS rn FROM books) SELECT category_id, title, price FROM r WHERE rn = 1;`',
      '`WITH r AS (SELECT category_id, title, price, RANK() OVER (PARTITION BY category_id ORDER BY price) AS rk FROM books) SELECT category_id, title, price FROM r WHERE rk = 1;`',
      '`SELECT category_id, title, price FROM books ORDER BY price, title LIMIT 1;`',
    ],
    answer: 1,
    explanation:
      'ROW_NUMBER with a tie-breaker numbers each category\'s books uniquely, so `rn = 1` is exactly one deterministic row per category. RANK = 1 returns *every* book tied for cheapest. LIMIT 1 applies to the whole result, not per group. The GROUP BY version runs in SQLite (which takes `title` from a row holding the minimum), but on ties the choice is arbitrary, and PostgreSQL rejects it outright.',
  },
];
