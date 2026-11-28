import type { QuizQuestion } from '../../types';

export const quiz: QuizQuestion[] = [
  {
    id: 'q1',
    prompt:
      "Nine employees have never handled an order. Online orders have `employee_id` = NULL. What does this query return?\n\n```sql\nSELECT name FROM employees\nWHERE id NOT IN (SELECT employee_id FROM orders);\n```",
    options: [
      'The nine employees who never handled an order',
      'No rows at all',
      'An error, because the subquery returns NULL',
      'Every employee, because NULLs are ignored',
    ],
    answer: 1,
    explanation:
      '`id NOT IN (5, 9, NULL)` expands to `id <> 5 AND id <> 9 AND id <> NULL`. The last comparison is unknown for every id, so the whole condition can never be true and every row is filtered out, without any error. Use `NOT EXISTS`, or add `WHERE employee_id IS NOT NULL` inside the subquery.',
  },
  {
    id: 'q2',
    prompt:
      "This query is meant to count books priced above **their own category's** average. It returns 23, but the right answer is 31. What's wrong?\n\n```sql\nSELECT COUNT(*) FROM books AS b\nWHERE price > (SELECT AVG(price) FROM books\n               WHERE category_id = category_id);\n```",
    options: [
      'AVG cannot be used inside a subquery',
      '`category_id = category_id` compares the inner table\'s column with itself, so the subquery averages every book',
      'The subquery needs GROUP BY category_id',
      'COUNT(*) counts NULL prices too',
    ],
    answer: 1,
    explanation:
      "An unqualified column binds to the nearest table that has it, which is the inner `books`. The condition is always true, the correlation disappears, and you get the count above the overall average. Write `FROM books AS b2 WHERE b2.category_id = b.category_id`. Adding GROUP BY would make the subquery return several rows, which is a different bug.",
  },
  {
    id: 'q3',
    prompt:
      'In SQLite, what happens when a scalar subquery used with `=` returns **three** rows?\n\n```sql\nSELECT title FROM books\nWHERE price = (SELECT price FROM books WHERE category_id = 13);\n```',
    options: [
      'SQLite raises "more than one row returned by a subquery"',
      'SQLite silently uses the first row the subquery returns',
      'The comparison becomes NULL, so no rows are returned',
      'It behaves like `IN` and matches any of the rows',
    ],
    answer: 1,
    explanation:
      "SQLite quietly takes the first row and ignores the rest. PostgreSQL and SQL Server raise an error instead, which is safer. If you mean \"equal to any of them\", write `IN (subquery)`. A scalar subquery that returns *zero* rows gives NULL.",
  },
  {
    id: 'q4',
    prompt: 'How many rows does this return?\n\n```sql\nWITH RECURSIVE n(x) AS (\n  SELECT 1\n  UNION ALL\n  SELECT x + 2 FROM n WHERE x < 10\n)\nSELECT x FROM n;\n```',
    options: ['5', '6', '10', 'It never stops'],
    answer: 1,
    explanation:
      'The rows are 1, 3, 5, 7, 9, 11. The WHERE clause tests the *previous* row: when x is 9, `9 < 10` is true, so 11 is produced. When x is 11 the test fails and the recursion ends. Five would require testing the new value instead.',
  },
  {
    id: 'q5',
    prompt: 'Which statements about CTEs are true in SQLite? *(Select all that apply.)*',
    options: [
      'A CTE exists only for the single statement it is attached to',
      'A later CTE in the same WITH clause can read from an earlier one',
      'A CTE is stored in the database schema, like a view',
      'A WITH clause can come before an UPDATE or DELETE',
      'Each CTE must be referenced exactly once',
    ],
    answer: [0, 1, 3],
    explanation:
      'CTEs are scoped to one statement, can be chained (each can use the ones defined before it), and can drive INSERT, UPDATE and DELETE. They are not stored, which is the job of a view, and a CTE can be referenced as many times as you like, including zero.',
  },
  {
    id: 'q6',
    prompt:
      "A `links` table contains `A → B`, `B → C` and `C → A`. What happens when you run this?\n\n```sql\nWITH RECURSIVE reach(stop) AS (\n  SELECT 'A'\n  UNION ALL\n  SELECT l.to_stop FROM links AS l\n  JOIN reach AS r ON l.from_stop = r.stop\n)\nSELECT COUNT(*) FROM reach;\n```",
    options: [
      'It returns 3',
      'It returns 4, because A is counted twice',
      'It keeps producing rows forever, until the query is cancelled',
      'SQLite detects the cycle and raises an error',
    ],
    answer: 2,
    explanation:
      "Each round finds the next stop, and because C leads back to A, every round produces one more row, so COUNT(*) never gets its final answer. SQLite has no built-in cycle detection. Changing `UNION ALL` to `UNION` fixes it here, because revisiting A produces a row that's already in the result, so the next round is empty.",
  },
  {
    id: 'q7',
    prompt:
      'The "total per order, excluding cancelled orders" calculation is needed by a dozen different reports, written by different people over the coming months. Where should it live?',
    options: ['In a CTE at the top of each report', 'In a view', 'In a derived table inside each report', 'In a correlated subquery'],
    answer: 1,
    explanation:
      'A view is stored in the schema, so every query and every person can reuse one definition, and a fix happens in one place. CTEs and derived tables only live inside a single statement, so each report would carry its own copy that can drift out of sync.',
  },
  {
    id: 'q8',
    prompt: 'Which query lists each customer who has placed at least one order, **exactly once**?',
    options: [
      '`SELECT c.first_name FROM customers c JOIN orders o ON o.customer_id = c.id;`',
      '`SELECT c.first_name FROM customers c WHERE EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id);`',
      '`SELECT c.first_name FROM customers c LEFT JOIN orders o ON o.customer_id = c.id;`',
      '`SELECT c.first_name FROM customers c WHERE c.id NOT IN (SELECT customer_id FROM orders);`',
    ],
    answer: 1,
    explanation:
      "EXISTS asks a yes/no question per customer, so each one appears once however many orders they have. The plain JOIN repeats a customer once per order (you'd need DISTINCT). The LEFT JOIN keeps customers with no orders too, and the NOT IN version answers the opposite question.",
  },
];
