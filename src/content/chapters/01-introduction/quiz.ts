import type { QuizQuestion } from '../../types';

export const quiz: QuizQuestion[] = [
  {
    id: 'q1',
    prompt: 'What is the job of a **primary key**?',
    options: [
      'To make the table load faster when it is opened',
      'To uniquely identify each row in a table',
      'To store the most important column first',
      'To link a table to a table in another database',
    ],
    answer: 1,
    explanation:
      'A primary key is a column (or set of columns) whose value is unique for every row and never changes, so the row can always be found and referenced. Indexes speed things up, but that is a side effect, not the purpose.',
  },
  {
    id: 'q2',
    prompt: 'The `books` table has a column `author_id` that holds values from `authors.id`. What is `books.author_id`?',
    options: ['A primary key', 'A foreign key', 'A duplicate column', 'An index'],
    answer: 1,
    explanation:
      'A foreign key is a column whose values point at the primary key of another table. It is how relational databases link rows across tables without copying data.',
  },
  {
    id: 'q3',
    prompt: 'Why does `books` store `author_id` instead of the author\'s name?',
    options: [
      'Numbers take less space, which is the only reason',
      'SQL cannot store text in more than one table',
      'So each author\'s details are stored once and can be corrected in one place',
      'Because author names are not allowed to repeat',
    ],
    answer: 2,
    explanation:
      'Storing each fact once avoids inconsistent copies. If the name lived on every book, a correction would have to update every copy — and missing one leaves the data contradicting itself. Space savings are a bonus, not the main point.',
  },
  {
    id: 'q4',
    prompt: 'SQL is called a **declarative** language. What does that mean?',
    options: [
      'You declare variables before using them',
      'You describe the result you want; the database decides how to compute it',
      'Every statement must be declared inside a transaction',
      'You write step-by-step instructions, like a loop',
    ],
    answer: 1,
    explanation:
      'In SQL you state *what* you want (which rows and columns). The query planner decides *how* — scan or index, in what order. Step-by-step instructions describe imperative languages such as Python or Java.',
  },
  {
    id: 'q5',
    prompt: 'Which statement belongs to **DDL** (Data Definition Language)?',
    options: ['`SELECT * FROM books`', '`UPDATE books SET price = 10`', '`CREATE TABLE tags (id INTEGER PRIMARY KEY)`', '`COMMIT`'],
    answer: 2,
    explanation: 'DDL changes structure: CREATE, ALTER and DROP. SELECT is DQL, UPDATE is DML, and COMMIT is TCL.',
  },
  {
    id: 'q6',
    prompt: 'Which of these are true about writing SQL? *(Select all that apply.)*',
    options: [
      'Keywords are case-insensitive: `select` and `SELECT` are the same',
      'Line breaks and extra spaces do not change the meaning',
      'Keywords must be written in uppercase or the query fails',
      'Semicolons separate statements when you run several at once',
    ],
    answer: [0, 1, 3],
    explanation:
      'Keywords are case-insensitive and whitespace is free; uppercase keywords are only a readability convention. Semicolons mark the end of each statement.',
  },
  {
    id: 'q7',
    prompt: "What's wrong with this query?\n\n```sql\nSELECT title FROM books WHERE title = \"Neon Tide\";\n```",
    options: [
      'Nothing — double and single quotes are interchangeable in SQL',
      'Text values should use single quotes; double quotes are for names like columns',
      'WHERE must come before FROM',
      'Column names must be in quotes too',
    ],
    answer: 1,
    explanation:
      "In standard SQL, `'Neon Tide'` is text and `\"Neon Tide\"` is an identifier (a column or table name). SQLite may accept it for backward compatibility, but PostgreSQL would report that the column does not exist.",
  },
  {
    id: 'q8',
    prompt: 'What does this statement do?\n\n```sql\nDELETE FROM orders;\n```',
    options: [
      'Nothing, because there is no WHERE clause',
      'Deletes the orders table entirely, including its structure',
      'Deletes every row in orders, leaving an empty table',
      'Asks for confirmation before deleting',
    ],
    answer: 2,
    explanation:
      'Without WHERE, DELETE removes every row. The table itself still exists (that would be `DROP TABLE orders`). There is no confirmation prompt — which is why you preview with SELECT and use transactions for risky changes.',
  },
];
