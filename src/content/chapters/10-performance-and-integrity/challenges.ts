import type { Exercise } from '../../types';

const PRICE_AUDIT_SETUP = `CREATE TABLE price_audit (
  id         INTEGER PRIMARY KEY,
  book_id    INTEGER NOT NULL REFERENCES books(id),
  old_price  REAL NOT NULL,
  new_price  REAL NOT NULL,
  changed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);`;

const DELIVERIES_SETUP = `CREATE TABLE deliveries (
  id           INTEGER PRIMARY KEY,
  book_id      INTEGER NOT NULL REFERENCES books(id),
  quantity     INTEGER NOT NULL CHECK (quantity > 0),
  delivered_on TEXT NOT NULL
);`;

/** Units sold per book from non-cancelled orders, with the category name. */
const SOLD_CTE = (includeCancelled = false) => `WITH sold AS (
  SELECT c.name AS category,
         b.title,
         SUM(oi.quantity) AS units_sold
  FROM order_items oi
  JOIN orders o     ON o.id = oi.order_id
  JOIN books b      ON b.id = oi.book_id
  JOIN categories c ON c.id = b.category_id${includeCancelled ? '' : "\n  WHERE o.status <> 'cancelled'"}
  GROUP BY b.id
)`;

const STREAKS = (opts: { distinct?: boolean; cancelled?: boolean; dayOfMonth?: boolean; limitOne?: boolean } = {}) => {
  const { distinct = true, cancelled = false, dayOfMonth = false, limitOne = false } = opts;
  const dayNumber = dayOfMonth ? "CAST(strftime('%d', d) AS INTEGER)" : 'julianday(d)';
  const tail = limitOne
    ? 'SELECT streak_start, streak_end, days FROM streaks ORDER BY days DESC, streak_start LIMIT 1;'
    : 'SELECT streak_start, streak_end, days FROM streaks WHERE days = (SELECT MAX(days) FROM streaks) ORDER BY streak_start;';
  return `WITH order_days AS (
  SELECT ${distinct ? 'DISTINCT ' : ''}order_date AS d
  FROM orders${cancelled ? '' : "\n  WHERE status <> 'cancelled'"}
),
islands AS (
  SELECT d,
         ${dayNumber} - ROW_NUMBER() OVER (ORDER BY d) AS island
  FROM order_days
),
streaks AS (
  SELECT MIN(d) AS streak_start,
         MAX(d) AS streak_end,
         COUNT(*) AS days
  FROM islands
  GROUP BY island
)
${tail}`;
};

const ORDERS_INDEX_PROBE = `SELECT EXISTS (
  SELECT 1 FROM pragma_index_list('orders') l
  WHERE l.partial = 0
    AND EXISTS (SELECT 1 FROM pragma_index_info(l.name) WHERE seqno = 0 AND name = 'customer_id')
    AND EXISTS (SELECT 1 FROM pragma_index_info(l.name) WHERE seqno = 1 AND name = 'order_date')
) AS has_customer_date_index`;

const EMAIL_INDEX_PROBE = `SELECT EXISTS (
  SELECT 1 FROM sqlite_schema
  WHERE type = 'index' AND tbl_name = 'customers'
    AND replace(replace(replace(replace(lower(sql), ' ', ''), char(10), ''), char(9), ''), '"', '') LIKE '%(lower(email)%'
) AS has_lower_email_index`;

export const challenges: Exercise[] = [
  {
    id: 'c10-speed-up-lookups',
    title: 'Speed Up Lookups',
    prompt: `The customer-service screen runs these two queries hundreds of times a minute:

\`\`\`sql
-- 1. Find a customer by email, whatever case they type it in
SELECT id, first_name, last_name
FROM customers
WHERE lower(email) = lower('Nina.Jensen@Example.com');

-- 2. Show that customer's orders, newest first
SELECT id, order_date, status
FROM orders
WHERE customer_id = 5
ORDER BY order_date DESC;
\`\`\`

Today the plans are \`SCAN customers\`, and \`SCAN orders\` plus \`USE TEMP B-TREE FOR ORDER BY\`. Create indexes (name them as you like) so that:

- query 1 becomes a **SEARCH** on \`customers\`, and
- query 2 becomes a **SEARCH** on \`orders\` **with no temporary B-tree** for the sort.

Don't change any data. Check both plans with \`EXPLAIN QUERY PLAN\` before you submit.`,
    dataset: 'bookstore',
    solution: `CREATE INDEX idx_customers_email_lower ON customers(lower(email));
CREATE INDEX idx_orders_customer_date ON orders(customer_id, order_date);`,
    check: {
      kind: 'state',
      probes: [
        {
          sql: ORDERS_INDEX_PROBE,
          label: 'orders has an index whose first column is customer_id and second column is order_date',
        },
        {
          sql: EMAIL_INDEX_PROBE,
          label: 'customers has an index on the expression lower(email)',
        },
        {
          sql: 'SELECT (SELECT COUNT(*) FROM orders) AS orders, (SELECT COUNT(*) FROM customers) AS customers',
          label: 'no rows were added or removed',
        },
      ],
    },
    hints: [
      'Query 1 compares `lower(email)`, not `email`, so an index on the plain column (or the existing UNIQUE one) can\'t be searched. Query 2 filters on one column and sorts on another.',
      'Use an expression index for query 1. For query 2, one composite index can serve both the filter and the sort if the columns are in the right order (leftmost-prefix rule).',
      `CREATE INDEX idx_customers_email_lower ON customers(___);
CREATE INDEX idx_orders_customer_date ON orders(___, ___);`,
    ],
    explanation: `An index stores the values it was built on, so \`WHERE lower(email) = ...\` can only SEARCH an index built on \`lower(email)\` itself — the plan then reads \`SEARCH customers USING INDEX idx_customers_email_lower (<expr>=?)\`.

For query 2, \`(customer_id, order_date)\` puts each customer's orders next to each other, already sorted by date. SQLite seeks to customer 5 and reads that slice **backwards** for the DESC order, so no sort is needed: \`SEARCH orders USING INDEX idx_orders_customer_date (customer_id=?)\`. An index on \`customer_id\` alone gives the SEARCH but keeps the temp B-tree; \`(order_date, customer_id)\` can't seek on the customer at all. As a bonus, this index also serves the foreign key from \`orders\` to \`customers\` — and if you added \`status\` as a third column it would be covering.`,
    difficulty: 'medium',
    wrongAnswers: [
      'CREATE INDEX ix_orders ON orders(order_date, customer_id); CREATE INDEX ix_email ON customers(lower(email));',
      'CREATE INDEX ix_orders ON orders(customer_id, order_date); CREATE INDEX ix_email ON customers(email);',
      'CREATE INDEX ix_orders ON orders(customer_id); CREATE INDEX ix_email ON customers(lower(email));',
      'CREATE INDEX ix_email ON customers(lower(email));',
    ],
  },
  {
    id: 'c10-audit-trail-trigger',
    title: 'Audit Trail Trigger',
    prompt: `Finance must be able to trace every price change. This table has already been created for you:

\`\`\`sql
${PRICE_AUDIT_SETUP}
\`\`\`

Create a trigger on \`books\` that inserts one row into \`price_audit\` — with \`book_id\`, \`old_price\` and \`new_price\` — **every time a book's price actually changes**. \`id\` and \`changed_at\` fill themselves in.

Updates that don't change the price must **not** be logged: updates to other columns (such as \`stock\`), and updates that set the price to the value it already has. An UPDATE that changes several books' prices must log one row per book.`,
    dataset: 'bookstore',
    setup: PRICE_AUDIT_SETUP,
    solution: `CREATE TRIGGER trg_books_price_audit
AFTER UPDATE OF price ON books
FOR EACH ROW
WHEN OLD.price <> NEW.price
BEGIN
  INSERT INTO price_audit (book_id, old_price, new_price)
  VALUES (OLD.id, OLD.price, NEW.price);
END;`,
    check: {
      kind: 'state',
      probes: [
        { sql: 'UPDATE books SET price = 21.99 WHERE id = 1', label: 'a price change is accepted' },
        { sql: 'UPDATE books SET stock = stock + 10 WHERE id = 2', label: 'a stock update is accepted' },
        { sql: 'UPDATE books SET price = price WHERE id = 3', label: 'setting a price to its current value is accepted' },
        { sql: 'UPDATE books SET price = ROUND(price * 0.9, 2) WHERE category_id = 13', label: 'a multi-row price update is accepted' },
        {
          sql: 'SELECT book_id, old_price, new_price FROM price_audit ORDER BY id',
          label: 'price_audit has exactly one row per real price change, with the right old and new prices',
        },
        { sql: 'SELECT id, price, stock FROM books WHERE id IN (1, 2, 3, 47) ORDER BY id', label: 'the updates themselves were applied' },
      ],
    },
    hints: [
      'You need a trigger that fires after a book is updated, and that can compare the price before and after the change.',
      '`AFTER UPDATE OF price ON books`, a `WHEN OLD.price <> NEW.price` clause, and an INSERT into `price_audit` in the body.',
      `CREATE TRIGGER trg_books_price_audit
AFTER UPDATE OF ___ ON books
WHEN ___
BEGIN
  INSERT INTO price_audit (book_id, old_price, new_price) VALUES (___, ___, ___);
END;`,
    ],
    explanation: `\`UPDATE OF price\` keeps the trigger quiet for updates that don't mention \`price\`, and \`WHEN OLD.price <> NEW.price\` filters out no-op updates like \`SET price = price\`. Because SQLite triggers run once **per row**, the Databases discount writes five audit rows from one statement.

AFTER is the natural choice for logging: by then the new row has passed its checks. And if anything fails later in the statement, SQLite undoes the audit rows together with the update, so the log can't record a change that never happened. Since \`price\` is NOT NULL, \`<>\` is safe; for a nullable column, use \`OLD.x IS NOT NEW.x\`, which treats NULL-to-value as a change. Anyone — an admin script, a bulk import, a future app — now leaves a trail.`,
    difficulty: 'medium',
    wrongAnswers: [
      'CREATE TRIGGER t AFTER UPDATE ON books BEGIN INSERT INTO price_audit (book_id, old_price, new_price) VALUES (OLD.id, OLD.price, NEW.price); END;',
      'CREATE TRIGGER t AFTER UPDATE OF price ON books BEGIN INSERT INTO price_audit (book_id, old_price, new_price) VALUES (OLD.id, OLD.price, NEW.price); END;',
      'CREATE TRIGGER t AFTER UPDATE OF price ON books WHEN OLD.price <> NEW.price BEGIN INSERT INTO price_audit (book_id, old_price, new_price) VALUES (NEW.id, NEW.price, OLD.price); END;',
      'CREATE TRIGGER t AFTER INSERT ON books BEGIN INSERT INTO price_audit (book_id, old_price, new_price) VALUES (NEW.id, NEW.price, NEW.price); END;',
    ],
  },
  {
    id: 'c10-atomic-restock',
    title: 'Atomic Restock',
    prompt: `A delivery arrived on **2025-01-15**: every book with **fewer than 5 copies** in stock has been topped up to **exactly 25 copies**. This table has been created for you:

\`\`\`sql
${DELIVERIES_SETUP}
\`\`\`

Record the delivery as **one transaction** that:

1. inserts one row into \`deliveries\` for each restocked book, with its \`book_id\`, the \`quantity\` actually delivered (25 minus its old stock) and \`delivered_on\` = \`'2025-01-15'\`;
2. sets the \`stock\` of those books to 25.

Books with 5 or more copies are not touched. Let SQLite assign the \`id\`s.`,
    dataset: 'bookstore',
    setup: DELIVERIES_SETUP,
    solution: `BEGIN;

INSERT INTO deliveries (book_id, quantity, delivered_on)
SELECT id, 25 - stock, '2025-01-15'
FROM books
WHERE stock < 5;

UPDATE books SET stock = 25 WHERE stock < 5;

COMMIT;`,
    check: {
      kind: 'state',
      probes: [
        {
          sql: 'SELECT book_id, quantity, delivered_on FROM deliveries ORDER BY book_id',
          label: 'deliveries has one row per restocked book, with the quantity actually delivered',
        },
        { sql: 'SELECT id, stock FROM books ORDER BY id', label: 'every low-stock book now has 25 copies, and no other book changed' },
        {
          sql: 'SELECT (SELECT SUM(stock) FROM books) - (SELECT COALESCE(SUM(quantity), 0) FROM deliveries) AS stock_before_delivery',
          label: 'the stock added equals the quantity delivered',
        },
      ],
    },
    hints: [
      'The delivered quantity depends on the *old* stock. Think about which statement must run first.',
      'Record the deliveries with `INSERT INTO deliveries (...) SELECT ... FROM books WHERE stock < 5` while the old stock is still there, then UPDATE the books. Wrap both in BEGIN ... COMMIT.',
      `BEGIN;
INSERT INTO deliveries (book_id, quantity, delivered_on) SELECT id, ___, '2025-01-15' FROM books WHERE ___;
UPDATE books SET stock = ___ WHERE ___;
COMMIT;`,
    ],
    explanation: `Fifteen books qualified, and 25 − stock gives each one's delivery size (25 for the out-of-stock titles, 24 for those with one copy left...). Order matters: once the UPDATE runs, every one of those books has 25 copies, the \`stock < 5\` filter matches nothing, and an INSERT run afterwards records an empty delivery — no error, just a silently missing log.

The transaction guarantees the log and the stock agree: either both changes are committed or neither is. The final probe checks that invariant directly — total stock minus total delivered equals the 1,385 copies on the shelves before the delivery.`,
    difficulty: 'medium',
    wrongAnswers: [
      "BEGIN; UPDATE books SET stock = 25 WHERE stock < 5; INSERT INTO deliveries (book_id, quantity, delivered_on) SELECT id, 25 - stock, '2025-01-15' FROM books WHERE stock < 5; COMMIT;",
      "BEGIN; INSERT INTO deliveries (book_id, quantity, delivered_on) SELECT id, 25, '2025-01-15' FROM books WHERE stock < 5; UPDATE books SET stock = 25 WHERE stock < 5; COMMIT;",
      "BEGIN; INSERT INTO deliveries (book_id, quantity, delivered_on) SELECT id, 25 - stock, '2025-01-15' FROM books WHERE stock < 5; UPDATE books SET stock = stock + 25 WHERE stock < 5; COMMIT;",
      "BEGIN; INSERT INTO deliveries (book_id, quantity, delivered_on) SELECT id, 25 - stock, '2025-01-15' FROM books WHERE stock < 5; UPDATE books SET stock = 25 WHERE stock < 5; ROLLBACK;",
    ],
  },
  {
    id: 'c10-top-2-per-category',
    title: 'Top 2 per Category',
    prompt: `For the "Bestsellers" shelf, find the **two best-selling books in each category**, by copies sold (\`quantity\`) in **non-cancelled** orders. Books that never sold are ignored.

If two books in a category sold the same number of copies, the one whose \`title\` comes first alphabetically ranks higher — so every category shows at most two books.

Return:

- \`category\` — the category name
- \`sales_rank\` — 1 or 2
- \`title\`
- \`units_sold\`

Sort by \`category\`, then \`sales_rank\`.`,
    dataset: 'bookstore',
    solution: `${SOLD_CTE()},
ranked AS (
  SELECT category,
         title,
         units_sold,
         ROW_NUMBER() OVER (PARTITION BY category
                            ORDER BY units_sold DESC, title) AS sales_rank
  FROM sold
)
SELECT category, sales_rank, title, units_sold
FROM ranked
WHERE sales_rank <= 2
ORDER BY category, sales_rank;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'This is the top-N-per-group pattern: number the books within each category, then keep the first two.',
      'Total units per book in one CTE, then `ROW_NUMBER() OVER (PARTITION BY category ORDER BY units_sold DESC, title)` in another, and filter `<= 2` outside.',
      `WITH sold AS (SELECT c.name AS category, b.title, SUM(oi.quantity) AS units_sold FROM ... WHERE ___ GROUP BY b.id),
ranked AS (SELECT category, title, units_sold, ROW_NUMBER() OVER (PARTITION BY ___ ORDER BY ___, ___) AS sales_rank FROM sold)
SELECT category, sales_rank, title, units_sold FROM ranked WHERE ___ ORDER BY category, sales_rank;`,
    ],
    explanation: `ROW_NUMBER guarantees exactly two rows per category, and the title tie-breaker decides the ties deterministically. Ties really happen here: in Biography, Data Science and Fantasy, the second and third books sold the same number of copies, so RANK or DENSE_RANK would put three books on the shelf, and ROW_NUMBER without the tie-breaker would pick one of them arbitrarily.

Which one is right is a business decision. "Show at most two" means ROW_NUMBER; "show everyone in the top two places" means RANK. State the rule in the report either way. Grouping by \`b.id\` rather than title keeps two different books with the same title apart.`,
    difficulty: 'medium',
    wrongAnswers: [
      `${SOLD_CTE()}, ranked AS (SELECT category, title, units_sold, RANK() OVER (PARTITION BY category ORDER BY units_sold DESC) AS sales_rank FROM sold) SELECT category, sales_rank, title, units_sold FROM ranked WHERE sales_rank <= 2 ORDER BY category, sales_rank;`,
      `${SOLD_CTE()}, ranked AS (SELECT category, title, units_sold, ROW_NUMBER() OVER (PARTITION BY category ORDER BY units_sold DESC, title DESC) AS sales_rank FROM sold) SELECT category, sales_rank, title, units_sold FROM ranked WHERE sales_rank <= 2 ORDER BY category, sales_rank;`,
      `${SOLD_CTE(true)}, ranked AS (SELECT category, title, units_sold, ROW_NUMBER() OVER (PARTITION BY category ORDER BY units_sold DESC, title) AS sales_rank FROM sold) SELECT category, sales_rank, title, units_sold FROM ranked WHERE sales_rank <= 2 ORDER BY category, sales_rank;`,
      `${SOLD_CTE()}, ranked AS (SELECT category, title, units_sold, ROW_NUMBER() OVER (ORDER BY units_sold DESC, title) AS sales_rank FROM sold) SELECT category, sales_rank, title, units_sold FROM ranked WHERE sales_rank <= 2 ORDER BY category, sales_rank;`,
    ],
  },
  {
    id: 'c10-ordering-streaks',
    title: 'Ordering Streaks',
    prompt: `The marketing team wants to brag about the store's best "busy streak". A **streak** is a run of consecutive calendar days on each of which at least one **non-cancelled** order was placed, with no day missing in between (a single day on its own is a streak of length 1).

Find the **longest** streak length in the data and return **every** streak of that length — there may be several. Return:

- \`streak_start\` — first date of the streak (\`YYYY-MM-DD\`)
- \`streak_end\` — last date of the streak
- \`days\` — number of days in the streak

Sort by \`streak_start\`.`,
    dataset: 'bookstore',
    solution: STREAKS(),
    check: { kind: 'result', ordered: true },
    hints: [
      'This is a gaps-and-islands problem. First reduce the data to one row per date with a non-cancelled order. For consecutive dates, the date and its position in the sorted list both increase by 1 per row.',
      'Number the distinct dates with ROW_NUMBER, and compute `julianday(date) - ROW_NUMBER() OVER (ORDER BY date)`: it is the same for every day of one streak. GROUP BY that value to get each streak\'s MIN, MAX and COUNT, then keep the streaks whose length equals the maximum.',
      `WITH order_days AS (SELECT DISTINCT order_date AS d FROM orders WHERE ___),
islands AS (SELECT d, julianday(d) - ROW_NUMBER() OVER (ORDER BY d) AS island FROM order_days),
streaks AS (SELECT MIN(d) AS streak_start, MAX(d) AS streak_end, COUNT(*) AS days FROM islands GROUP BY ___)
SELECT streak_start, streak_end, days FROM streaks WHERE days = (SELECT ___ FROM streaks) ORDER BY streak_start;`,
    ],
    explanation: `\`julianday(d)\` turns each date into a day number. Subtracting the row number leaves a value that stays constant while the dates are consecutive and jumps after every gap — an island id. Grouping by it turns each island into one streak row.

Three details make or break it:

- **DISTINCT dates.** Several orders on one day would get several row numbers but the same day number, breaking the island arithmetic (and inflating the counts).
- **Real calendar arithmetic.** \`julianday\` handles month ends: the streak 2024-05-30 → 2024-06-01 crosses into June. Using the day of the month (\`strftime('%d', ...)\`) would split it.
- **Ties.** Six different streaks last 3 days. \`ORDER BY days DESC LIMIT 1\` would report just one of them; comparing with \`MAX(days)\` returns all six.

Also note the cancelled orders: counting them, three 4-day streaks appear — none of which the store actually sold on every day of.`,
    difficulty: 'hard',
    wrongAnswers: [
      STREAKS({ cancelled: true }),
      STREAKS({ limitOne: true }),
      STREAKS({ distinct: false }),
      STREAKS({ dayOfMonth: true }),
    ],
  },
];
