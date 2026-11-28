import type { QuizQuestion } from '../../types';

export const quiz: QuizQuestion[] = [
  {
    id: 'q1',
    prompt: 'The `orders` table has an index on `order_date` (stored as `YYYY-MM-DD` text). Which filter for orders placed in 2024 lets the database use that index?',
    options: [
      "`WHERE strftime('%Y', order_date) = '2024'`",
      "`WHERE order_date >= '2024-01-01' AND order_date < '2025-01-01'`",
      "`WHERE substr(order_date, 1, 4) = '2024'`",
      "`WHERE CAST(strftime('%Y', order_date) AS INTEGER) = 2024`",
    ],
    answer: 1,
    explanation:
      'All four return the same rows, but only the range keeps `order_date` bare. The index stores the original date values, so a function applied to the column means computing it for every row (a full scan). ISO dates compare correctly as text, so a range is both correct and sargable.',
  },
  {
    id: 'q2',
    prompt: "What does this query return in SQLite?\n\n```sql\nSELECT concat_ws('-', 'A', NULL, 'B') AS x,\n       'A' || NULL || 'B'             AS y;\n```",
    options: ['`x` = `A-B`, `y` = NULL', '`x` = `A--B`, `y` = `AB`', '`x` = NULL, `y` = NULL', '`x` = `A-B`, `y` = `AB`'],
    answer: 0,
    explanation:
      '`concat_ws()` skips NULL arguments *and* their separators, so you get `A-B` with a single hyphen. `||` follows the NULL-in, NULL-out rule: one NULL piece makes the whole result NULL. (`concat()` would give `AB`, treating NULL as an empty string.)',
  },
  {
    id: 'q3',
    prompt: "What does `SELECT date('2024-01-31', '+1 month');` return in SQLite?",
    options: ['`2024-02-29`', '`2024-02-28`', '`2024-03-02`', 'NULL, because February 31 does not exist'],
    answer: 2,
    explanation:
      "SQLite changes the month first, producing \"2024-02-31\", then normalises the two extra days into March: `2024-03-02`. PostgreSQL, MySQL and SQL Server would clamp to `2024-02-29`. In SQLite, add the `'floor'` modifier or start from `'start of month'` to avoid the overflow.",
  },
  {
    id: 'q4',
    prompt: "Eight books were published in 2021, yet this query returns `0`. Why?\n\n```sql\nSELECT COUNT(*) FROM books\nWHERE strftime('%Y', published_date) = 2021;\n```",
    options: [
      '`strftime()` returns text, and SQLite does not convert when comparing a function result with a number, so text never equals 2021',
      '`published_date` is stored as a Julian day number, so `%Y` cannot read it',
      'The year code is `%y`, not `%Y`',
      'COUNT(*) skips rows where a function was used in WHERE',
    ],
    answer: 0,
    explanation:
      "`strftime()` always returns text (`'2021'`). Because neither side of `=` is a column with a numeric affinity, no conversion happens, and a text value is never equal to a number. Compare with `'2021'` or use `CAST(strftime('%Y', published_date) AS INTEGER) = 2021`. (`%y` would give a two-digit year, `'21'`.)",
  },
  {
    id: 'q5',
    prompt: "A book costs 9.99. Which label does this expression give it?\n\n```sql\nCASE\n  WHEN price < 30 THEN 'Standard'\n  WHEN price < 15 THEN 'Budget'\n  ELSE 'Premium'\nEND\n```",
    options: ["`'Budget'`", "`'Standard'`", "`'Premium'`", 'NULL'],
    answer: 1,
    explanation:
      "CASE returns the result of the **first** WHEN that is true. 9.99 < 30 is true, so the answer is `'Standard'`, and the `Budget` branch can never be reached. Put the most specific (smallest) threshold first.",
  },
  {
    id: 'q6',
    prompt: 'Which of these expressions evaluate to NULL in SQLite? *(Select all that apply.)*',
    options: ['`upper(NULL)`', "`coalesce(NULL, 'x')`", '`max(1, NULL, 3)`', "`concat('a', NULL)`", '`10 / 0`'],
    answer: [0, 2, 4],
    explanation:
      "`upper(NULL)` follows NULL-in, NULL-out. Multi-argument `max()` returns NULL if any argument is NULL (unlike the aggregate `MAX(column)`, which skips NULLs). SQLite returns NULL for division by zero, where PostgreSQL would raise an error. `coalesce()` exists to replace NULL, so it returns `'x'`, and `concat()` treats NULL as empty and returns `'a'`.",
  },
  {
    id: 'q7',
    prompt: 'What does this return?\n\n```sql\nSELECT 7 / 2, round(7 / 2.0), CAST(7.9 AS INTEGER);\n```',
    options: ['`3`, `4.0`, `7`', '`3.5`, `4.0`, `8`', '`3`, `3.0`, `7`', '`3`, `4.0`, `8`'],
    answer: 0,
    explanation:
      '`7 / 2` divides two integers, so the remainder is dropped: 3. `7 / 2.0` is 3.5, and `round()` sends halves away from zero: 4.0. `CAST(... AS INTEGER)` truncates rather than rounds, so 7.9 becomes 7.',
  },
  {
    id: 'q8',
    prompt:
      'You need revenue per unit sold, and some rows have `units = 0`. The query must also run unchanged on PostgreSQL, where dividing by zero is an error. Which expression should you use?',
    options: ['`revenue / units`', '`revenue / NULLIF(units, 0)`', '`revenue / COALESCE(units, 0)`', '`NULLIF(revenue / units, 0)`'],
    answer: 1,
    explanation:
      '`NULLIF(units, 0)` turns a zero divisor into NULL, so the division yields NULL instead of failing. `revenue / units` happens to return NULL in SQLite but errors in PostgreSQL. `COALESCE(units, 0)` does the opposite of what you want (it turns NULL *into* 0), and `NULLIF(revenue / units, 0)` still performs the failing division first.',
  },
];
