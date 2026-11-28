import type { QuizQuestion } from '../../types';

export const quiz: QuizQuestion[] = [
  {
    id: 'q1',
    prompt:
      "You run this and get one line of output:\n\n```sql\nEXPLAIN QUERY PLAN\nSELECT * FROM orders WHERE customer_id = 35;\n```\n\n`SCAN orders`\n\nWhat does it tell you?",
    options: [
      'SQLite will read every row of `orders` and test each one, because no index helps with `customer_id`',
      'SQLite will jump straight to customer 35\'s orders using the primary key',
      'The query has already run and scanned 18 rows',
      'The table is corrupted and needs to be scanned for errors',
    ],
    answer: 0,
    explanation:
      'SCAN means a full pass over the table. A lookup through an index or the primary key would say SEARCH instead. EXPLAIN QUERY PLAN only describes the plan — it doesn\'t run the query — and `customer_id` is not the primary key of `orders`, so the primary key can\'t help here. An index on `orders(customer_id)` would turn this into a SEARCH.',
  },
  {
    id: 'q2',
    prompt:
      'There is one index: `CREATE INDEX idx ON orders(customer_id, order_date);`. Which queries can use it to **SEARCH** `orders`? *(Select all that apply.)*',
    options: [
      "`SELECT * FROM orders WHERE customer_id = 5`",
      "`SELECT * FROM orders WHERE customer_id = 5 AND order_date >= '2024-01-01'`",
      "`SELECT * FROM orders WHERE order_date >= '2024-01-01'`",
      '`SELECT * FROM orders WHERE customer_id = 5 ORDER BY order_date`',
    ],
    answer: [0, 1, 3],
    explanation:
      'A composite index is sorted by `customer_id` first, then `order_date` — like a phone book sorted by surname, then first name. Any query that fixes the leftmost column can seek into it, and within one customer the rows are already in date order, so the ORDER BY needs no sort. A condition on `order_date` alone has no single starting point (dates are only sorted *within* each customer), so it falls back to a scan — the leftmost-prefix rule.',
  },
  {
    id: 'q3',
    prompt: 'There is an index on `orders(order_date)`, which holds dates as `YYYY-MM-DD` text. Which WHERE clause for "orders placed in March 2024" lets SQLite **SEARCH** that index?',
    options: [
      "`WHERE strftime('%Y-%m', order_date) = '2024-03'`",
      "`WHERE order_date LIKE '2024-03%'`",
      "`WHERE order_date >= '2024-03-01' AND order_date < '2024-04-01'`",
      "`WHERE date(order_date) BETWEEN '2024-03-01' AND '2024-03-31'`",
    ],
    answer: 2,
    explanation:
      "Only the range leaves `order_date` bare (sargable), so SQLite can seek to the first March date and stop at April. Wrapping the column in `strftime()` or `date()` forces the function to be computed for every row. The LIKE version is tempting, but in SQLite LIKE is case-insensitive and can only use an index declared `COLLATE NOCASE`, so it scans too.",
  },
  {
    id: 'q4',
    prompt:
      'In SQLite, book 1 has 52 copies and book 3 has 1. A program runs these statements one by one, **ignores** the error on the third, and then runs COMMIT:\n\n```sql\nBEGIN;\nUPDATE books SET stock = stock + 5 WHERE id = 1;\nUPDATE books SET stock = stock - 5 WHERE id = 3;  -- fails: CHECK (stock >= 0)\nCOMMIT;\n```\n\nWhat is committed?',
    options: [
      'Nothing — the error rolled back the whole transaction',
      'Book 1 has 57 copies; book 3 still has 1',
      'Book 1 has 57 copies; book 3 has -4',
      'COMMIT fails because the transaction is in an error state',
    ],
    answer: 1,
    explanation:
      'In SQLite a failing statement is undone by itself, but the transaction stays open and earlier statements remain in it — so COMMIT saves the +5 on book 1 without the matching −5. That is exactly why application code must ROLLBACK when any statement in a transaction fails. "COMMIT fails" describes PostgreSQL, which marks the transaction as aborted after an error.',
  },
  {
    id: 'q5',
    prompt:
      'Transaction A reads the stock of book 3 and gets 1. Transaction B then sells the last copy, sets stock to 0 and **commits**. Still inside the same transaction, A reads the stock again and gets 0. Which anomaly is this?',
    options: ['Dirty read', 'Non-repeatable read', 'Phantom read', 'Deadlock'],
    answer: 1,
    explanation:
      'The same row read twice in one transaction returned different committed values: a non-repeatable read, allowed under READ COMMITTED and prevented by REPEATABLE READ and SERIALIZABLE. It would be a dirty read only if B had *not* committed yet. A phantom read is about *new rows* appearing in a repeated query, such as a count of pending orders growing.',
  },
  {
    id: 'q6',
    prompt: 'Which statements about triggers in SQLite are true? *(Select all that apply.)*',
    options: [
      "A BEFORE trigger can reject a change by calling `RAISE(ABORT, 'message')`",
      'In an AFTER INSERT trigger, `OLD` holds the row that was just inserted',
      'An UPDATE that changes 10 rows fires a FOR EACH ROW trigger 10 times',
      'INSTEAD OF triggers can make a view accept UPDATE statements',
    ],
    answer: [0, 2, 3],
    explanation:
      'An INSERT has no "before" row, so its trigger only has `NEW`; `OLD` exists for UPDATE and DELETE. SQLite triggers always run once per affected row, RAISE(ABORT) cancels the statement with your message, and INSTEAD OF triggers (on views only) define what an INSERT, UPDATE or DELETE on the view should do to the real tables.',
  },
  {
    id: 'q7',
    prompt:
      'Customer 7 has **3** orders and **2** reviews. What does this query return for them?\n\n```sql\nSELECT c.id, COUNT(o.id) AS orders, COUNT(r.id) AS reviews\nFROM customers c\nLEFT JOIN orders  o ON o.customer_id = c.id\nLEFT JOIN reviews r ON r.customer_id = c.id\nWHERE c.id = 7\nGROUP BY c.id;\n```',
    options: ['orders = 3, reviews = 2', 'orders = 6, reviews = 6', 'orders = 5, reviews = 5', 'orders = 3, reviews = 6'],
    answer: 1,
    explanation:
      'Each of the 3 order rows is paired with each of the 2 review rows, so the join produces 6 rows and both COUNTs see 6 non-NULL values. This is fan-out. Aggregate each table separately (subqueries or CTEs grouped by `customer_id`) and join the small results; `COUNT(DISTINCT ...)` patches counts but not sums.',
  },
  {
    id: 'q8',
    prompt:
      "The `staff` table has salaries 100, 100, 90 and 80. What does this query return?\n\n```sql\nSELECT salary FROM staff\nORDER BY salary DESC\nLIMIT 1 OFFSET 1;\n```",
    options: ['100', '90', '80', 'No rows'],
    answer: 0,
    explanation:
      'OFFSET skips one *row*, and the second row is the other 100. If you meant "the second-highest salary *value*", add DISTINCT (`SELECT DISTINCT salary ... LIMIT 1 OFFSET 1` gives 90) or filter on `DENSE_RANK() OVER (ORDER BY salary DESC) = 2`. ROW_NUMBER = 2 makes the same mistake as the plain OFFSET.',
  },
];
