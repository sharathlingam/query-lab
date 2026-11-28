import type { QuizQuestion } from '../../types';

export const quiz: QuizQuestion[] = [
  {
    id: 'q1',
    prompt:
      'A shop keeps one wide table with a row per order line, and each row repeats the customer\'s email. A customer changes her email and a support agent updates only the row for her latest order. Now the table shows two different emails for her. What is this called?',
    options: ['An update anomaly', 'An insert anomaly', 'A delete anomaly', 'A foreign key violation'],
    answer: 0,
    explanation:
      'An **update anomaly** happens when one fact is stored in several rows and only some copies get changed, leaving the data contradicting itself. An insert anomaly is being unable to record a fact without unrelated data (a book with no order); a delete anomaly is losing a fact by deleting something else. No foreign key is involved in a single-table design.',
  },
  {
    id: 'q2',
    prompt: `Given these tables:

\`\`\`text
authors            books
id | name          id | author_id
 1 | Ann           10 | 1
 2 | Ben           11 | 1
 3 | Cy            12 | 3
\`\`\`

How many rows does this query return?

\`\`\`sql
SELECT a.name, b.id
FROM authors a
LEFT JOIN books b ON b.author_id = a.id;
\`\`\``,
    options: ['3', '4', '5', '9'],
    answer: 1,
    explanation:
      'Ann matches two books (2 rows), Cy matches one (1 row), and Ben matches none but is kept by the LEFT JOIN with a NULL `b.id` (1 row): 4 in total. 3 would be an INNER JOIN; 9 would be a CROSS JOIN (every author with every book).',
  },
  {
    id: 'q3',
    prompt: `This query should list **every** customer, with their 2024 orders if they have any. Customers with no 2024 orders are missing from the result. Why?

\`\`\`sql
SELECT c.first_name, o.id, o.order_date
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id
WHERE o.order_date >= '2024-01-01';
\`\`\``,
    options: [
      'LEFT JOIN only keeps rows that have a match in both tables',
      'Dates must be compared with a date function, not as text',
      'The date filter in WHERE runs after the join and removes the NULL-padded rows; it belongs in the ON clause',
      'The join condition is written backwards and should be `c.id = o.customer_id`',
    ],
    answer: 2,
    explanation:
      'For a customer without a 2024 order, the LEFT JOIN produces a row where `o.order_date` is NULL. WHERE then tests `NULL >= \'2024-01-01\'`, which isn\'t true, and drops the row, turning the LEFT JOIN into an inner join. Writing `ON o.customer_id = c.id AND o.order_date >= \'2024-01-01\'` keeps every customer. The order of the two sides of `=` makes no difference, and ISO date strings compare correctly as text.',
  },
  {
    id: 'q4',
    prompt:
      'You want every pair of **different** books that share a price, with each pair listed **once**. Which join condition does that?',
    options: [
      '`ON b.price = a.price`',
      '`ON b.price = a.price AND a.id <> b.id`',
      '`ON b.price = a.price AND a.id < b.id`',
      '`ON b.price = a.price AND a.id = b.id`',
    ],
    answer: 2,
    explanation:
      '`a.id < b.id` excludes self-pairs (an id is never less than itself) and keeps only one of the two mirror orderings of each pair. `a.id <> b.id` removes self-pairs but lists every pair twice, as (A, B) and (B, A). With no id condition you also get each book paired with itself, and `a.id = b.id` returns *only* self-pairs.',
  },
  {
    id: 'q5',
    prompt:
      'Students can enrol in many courses, and each course has many students. Each enrolment also records a grade. How should this be modelled?',
    options: [
      'Add a `course_ids` column to `students` holding a comma-separated list',
      'Add a `course_id` foreign key to `students`',
      'Create an `enrollments` table with `student_id` and `course_id` foreign keys plus a `grade` column',
      'Add `course_id_1`, `course_id_2` and `course_id_3` columns to `students`',
    ],
    answer: 2,
    explanation:
      'A many-to-many relationship needs a **junction table**: one row per (student, course) pair, with facts about the pair, such as the grade, stored on that row. A single `course_id` on students allows only one course; lists in a cell and numbered columns break first normal form and can\'t be searched or constrained properly.',
  },
  {
    id: 'q6',
    prompt: 'Which statements about foreign keys in SQLite are true? *(Select all that apply.)*',
    options: [
      'Plain SQLite does not enforce them unless the connection runs `PRAGMA foreign_keys = ON`',
      'SQLite automatically creates an index on every foreign key column',
      'A NULL in a foreign key column is allowed and is not checked against the parent table',
      '`ON DELETE CASCADE` deletes the child rows when their parent row is deleted',
    ],
    answer: [0, 2, 3],
    explanation:
      'Enforcement is off by default in SQLite for backwards compatibility and must be switched on per connection (Query Lab does it for you). NULL means "no related row", so it isn\'t checked, which is how optional relationships work. CASCADE makes deletes follow the relationship. SQLite does **not** index foreign key columns automatically; you should usually create those indexes yourself.',
  },
  {
    id: 'q7',
    prompt: `Table \`a\` has a column \`v\` with the values 1, 2, 2. Table \`b\` has a column \`v\` with the values 2, 3.

How many rows does this return?

\`\`\`sql
SELECT v FROM a
EXCEPT
SELECT v FROM b;
\`\`\``,
    options: ['0', '1', '2', '3'],
    answer: 1,
    explanation:
      'EXCEPT returns the distinct rows of the first query that don\'t appear in the second. Both 2s are removed because 2 is in `b`, leaving just 1. EXCEPT, INTERSECT and UNION all remove duplicates; only UNION ALL keeps them.',
  },
  {
    id: 'q8',
    prompt: 'You create `CREATE VIEW cheap_books AS SELECT id, title, price FROM books WHERE price < 10;` and later lower another book\'s price to 8.99. What happens when you query `cheap_books`?',
    options: [
      'The book is missing until you refresh the view',
      'The query fails, because the table changed after the view was created',
      'The book appears only if you query it with `SELECT * FROM books` first',
      'The book appears, because the view re-runs its SELECT against the current table every time',
    ],
    answer: 3,
    explanation:
      'A view stores its query, not its rows, so it always reflects the current data. Views that store rows and need refreshing are **materialized views**, which SQLite doesn\'t have (PostgreSQL and Oracle do). Changing data never breaks a view; dropping a table it depends on would.',
  },
];
