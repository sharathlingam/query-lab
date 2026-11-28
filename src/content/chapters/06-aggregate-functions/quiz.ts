import type { QuizQuestion } from '../../types';

export const quiz: QuizQuestion[] = [
  {
    id: 'q1',
    prompt: `The table \`t\` has a column \`x\` with these four values: \`5\`, \`NULL\`, \`5\`, \`8\`. What does this return?

\`\`\`sql
SELECT count(*), count(x), count(DISTINCT x) FROM t;
\`\`\``,
    options: ['`4, 4, 3`', '`4, 3, 2`', '`3, 3, 2`', '`4, 3, 3`'],
    answer: 1,
    explanation:
      '`count(*)` counts rows (4). `count(x)` counts non-NULL values (5, 5, 8 → 3). `count(DISTINCT x)` counts different non-NULL values (5 and 8 → 2). NULL is never counted by `count(x)` and is not treated as a distinct value either.',
  },
  {
    id: 'q2',
    prompt: `A column \`score\` holds the values \`10\`, \`NULL\` and \`20\`. What is \`avg(score)\`?`,
    options: ['`10.0`', '`15.0`', '`NULL`', 'An error, because of the NULL'],
    answer: 1,
    explanation:
      'Aggregates other than `count(*)` ignore NULLs, so `avg` adds the two known values and divides by 2: 15.0. You would get 10.0 only if the NULL were treated as 0 (`avg(coalesce(score, 0))`). `avg` returns NULL only when *every* input is NULL or there are no rows.',
  },
  {
    id: 'q3',
    prompt: `This query is meant to list authors with at least three books, but it fails. What's the fix?

\`\`\`sql
SELECT a.name, count(*) AS books
FROM authors a
JOIN books b ON b.author_id = a.id
WHERE count(*) >= 3
GROUP BY a.id, a.name;
\`\`\``,
    options: [
      'Move `count(*) >= 3` from WHERE into a HAVING clause after GROUP BY',
      'Replace `count(*)` with `count(b.id)` in the WHERE clause',
      'Write `WHERE books >= 3`, using the alias',
      'Put the WHERE clause after GROUP BY',
    ],
    answer: 0,
    explanation:
      'WHERE runs before grouping, one row at a time, when no counts exist yet, so it can\'t use aggregates in any form or position. HAVING runs after the groups are built and their aggregates computed. Using the alias in WHERE fails for the same reason: the SELECT list hasn\'t been evaluated yet.',
  },
  {
    id: 'q4',
    prompt: '26 of 220 orders were cancelled. Which expression returns `11.8`?',
    options: [
      '`round(26 / 220 * 100, 1)`',
      '`round(100 * 26 / 220, 1)`',
      '`round(100.0 * 26 / 220, 1)`',
      '`round(26 / 220, 1) * 100`',
    ],
    answer: 2,
    explanation:
      'In SQLite, integer divided by integer is integer division. `26 / 220` is 0, so the first and last options give 0. `100 * 26 / 220` is `2600 / 220` = 11 (the fraction is dropped before `round` sees it). Starting with the real number `100.0` keeps every step in real arithmetic: 11.818..., rounded to 11.8.',
  },
  {
    id: 'q5',
    prompt:
      'Customer 22 has 4 orders and has written 3 reviews. What does this return?\n\n```sql\nSELECT count(*)\nFROM customers c\nJOIN orders o  ON o.customer_id = c.id\nJOIN reviews r ON r.customer_id = c.id\nWHERE c.id = 22;\n```',
    options: ['`3`', '`4`', '`7`', '`12`'],
    answer: 3,
    explanation:
      'Nothing links a particular order to a particular review, so each of the 4 orders pairs with each of the 3 reviews: 12 joined rows. This is **fan-out**, and it inflates every aggregate over the result. Count each "many" table in a separate query, or use `count(DISTINCT o.id)` and `count(DISTINCT r.id)`.',
  },
  {
    id: 'q6',
    prompt: 'Which statements about aggregation in SQLite are true? *(Select all that apply.)*',
    options: [
      'All NULL values in a GROUP BY column end up in a single group',
      'SQLite raises an error if you select a column that is neither grouped nor aggregated',
      '`sum(x)` over zero rows returns NULL, while `total(x)` returns 0.0',
      '`count(DISTINCT x)` does not count NULL',
    ],
    answer: [0, 2, 3],
    explanation:
      'GROUP BY treats NULLs as one group. `sum` of nothing is NULL (use `total()` or `coalesce(sum(x), 0)` for zero), and `count(DISTINCT x)` skips NULLs like every `count(x)`. SQLite does **not** reject "bare" columns: it quietly returns a value from an arbitrary row of the group, which is why you must check this rule yourself. PostgreSQL and SQL Server do raise an error.',
  },
  {
    id: 'q7',
    prompt:
      'You want one row per country with the total number of orders **and** the number of cancelled orders. Which query does that?',
    options: [
      "`SELECT c.country, count(*), count(*) FILTER (WHERE o.status = 'cancelled') FROM orders o JOIN customers c ON c.id = o.customer_id GROUP BY c.country`",
      "`SELECT c.country, count(*), count(*) FROM orders o JOIN customers c ON c.id = o.customer_id WHERE o.status = 'cancelled' GROUP BY c.country`",
      "`SELECT c.country, count(*), count(o.status = 'cancelled') FROM orders o JOIN customers c ON c.id = o.customer_id GROUP BY c.country`",
      "`SELECT c.country, count(*), count(*) FROM orders o JOIN customers c ON c.id = o.customer_id GROUP BY c.country HAVING o.status = 'cancelled'`",
    ],
    answer: 0,
    explanation:
      'FILTER restricts the rows fed to one aggregate while the others still see the whole group. The WHERE version removes non-cancelled orders from *both* counts. `count(o.status = \'cancelled\')` counts every row, because the comparison produces 0 or 1 and both are non-NULL. HAVING filters whole groups, not individual rows, and `o.status` isn\'t a group-level value.',
  },
  {
    id: 'q8',
    prompt: `In what logical order does the database process these clauses?

\`\`\`sql
SELECT category_id, count(*) AS books
FROM books
WHERE price > 10
GROUP BY category_id
HAVING count(*) > 3
ORDER BY books DESC;
\`\`\``,
    options: [
      'SELECT → FROM → WHERE → GROUP BY → HAVING → ORDER BY',
      'FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY',
      'FROM → GROUP BY → WHERE → HAVING → SELECT → ORDER BY',
      'FROM → WHERE → SELECT → GROUP BY → HAVING → ORDER BY',
    ],
    answer: 1,
    explanation:
      'Rows are gathered (FROM), filtered (WHERE), grouped and aggregated (GROUP BY), the groups filtered (HAVING), the output columns computed (SELECT) and finally sorted (ORDER BY). That\'s why WHERE can\'t use aggregates, HAVING can, and ORDER BY can refer to the `books` alias. Writing order and logical order differ: SELECT is written first but evaluated near the end.',
  },
];
