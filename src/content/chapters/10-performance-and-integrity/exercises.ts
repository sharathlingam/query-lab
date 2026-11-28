import type { Exercise } from '../../types';

/** Normalised text of a partial index's WHERE clause: lowercased, whitespace and double quotes removed. */
const partialWhere = (indexName: string) =>
  `SELECT substr(x, instr(x, 'where') + 5) AS index_condition FROM (SELECT replace(replace(replace(replace(replace(lower(sql), ' ', ''), char(10), ''), char(13), ''), char(9), ''), '"', '') AS x FROM sqlite_schema WHERE name = '${indexName}')`;

const ANTI_JOIN = (cat: number, cancelled: boolean) =>
  `SELECT 1 FROM orders o JOIN order_items oi ON oi.order_id = o.id JOIN books b ON b.id = oi.book_id WHERE o.customer_id = c.id${cancelled ? " AND o.status <> 'cancelled'" : ''} AND b.category_id = ${cat}`;

export const exercises: Exercise[] = [
  // ── Lesson 1: how queries execute ───────────────────────────────────────
  {
    id: 'c10-list-indexes',
    title: 'Which indexes exist?',
    prompt: `SQLite describes its own schema in a built-in table called \`sqlite_schema\`, with one row per table, index, view and trigger. Its columns include \`type\` (\`'table'\`, \`'index'\`, ...), \`name\`, \`tbl_name\` (the table the object belongs to) and \`sql\` (the statement that created it — NULL for objects SQLite created automatically).

List every **index** in the bookstore database. Return:

- \`name\`
- \`tbl_name\`
- \`is_automatic\` — 1 if SQLite created the index itself (its \`sql\` is NULL), otherwise 0

Sort by \`name\`.`,
    dataset: 'bookstore',
    solution: `SELECT name,
       tbl_name,
       sql IS NULL AS is_automatic
FROM sqlite_schema
WHERE type = 'index'
ORDER BY name;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Query `sqlite_schema` like any other table, keeping only the rows that describe indexes.',
      'Filter with `WHERE type = \'index\'`. A comparison such as `sql IS NULL` evaluates to 1 or 0, so it can be a column by itself.',
      "SELECT name, tbl_name, sql ___ AS is_automatic FROM sqlite_schema WHERE type = ___ ORDER BY name;",
    ],
    explanation: `The bookstore has no hand-made indexes, but it has three automatic ones: \`sqlite_autoindex_categories_1\`, \`sqlite_autoindex_customers_1\` and \`sqlite_autoindex_publishers_1\`. SQLite creates them to enforce the UNIQUE constraints on \`categories.name\`, \`customers.email\` and \`publishers.name\` — which is why the email lookup in the lesson could SEARCH.

Primary keys declared \`INTEGER PRIMARY KEY\` don't need an index at all: the id *is* the row's address in the table's own B-tree. Remember that \`sql = NULL\` is never true; testing for NULL needs IS NULL.`,
    difficulty: 'easy',
    wrongAnswers: [
      'SELECT name, tbl_name, sql IS NULL AS is_automatic FROM sqlite_schema ORDER BY name;',
      "SELECT name, tbl_name, sql = NULL AS is_automatic FROM sqlite_schema WHERE type = 'index' ORDER BY name;",
      "SELECT name, tbl_name FROM sqlite_schema WHERE type = 'index' ORDER BY name;",
      "SELECT name, tbl_name, sql IS NULL AS is_automatic FROM sqlite_schema WHERE type = 'table' ORDER BY name;",
    ],
  },

  // ── Lesson 2: indexes ───────────────────────────────────────────────────
  {
    id: 'c10-composite-index',
    title: 'An index for the fulfilment screen',
    prompt: `The fulfilment screen runs this query all day:

\`\`\`sql
SELECT id, customer_id
FROM orders
WHERE status = 'shipped' AND order_date >= '2024-06-01';
\`\`\`

Create **one** composite index named \`idx_orders_status_date\` on the \`orders\` table, covering \`status\` and \`order_date\`, so that **both** conditions can be used by an index SEARCH. Choose the column order carefully. Don't create any other index.

Check your work with \`EXPLAIN QUERY PLAN\`: the plan should mention \`(status=? AND order_date>?)\`.`,
    dataset: 'bookstore',
    solution: `CREATE INDEX idx_orders_status_date ON orders(status, order_date);`,
    check: {
      kind: 'state',
      probes: [
        {
          sql: `SELECT name, "unique", partial FROM pragma_index_list('orders') ORDER BY name`,
          label: 'orders has exactly one index: idx_orders_status_date (not UNIQUE, not partial)',
        },
        {
          sql: `SELECT seqno, name FROM pragma_index_info('idx_orders_status_date') ORDER BY seqno`,
          label: 'idx_orders_status_date indexes status first, then order_date',
        },
      ],
    },
    hints: [
      'A composite index is sorted by its first column, then by the second. Which column is tested with `=` and which with a range?',
      'Equality columns go first, the range column last: `status`, then `order_date`.',
      'CREATE INDEX idx_orders_status_date ON orders(___, ___);',
    ],
    explanation: `In an index on \`(status, order_date)\`, all the shipped orders sit together, already sorted by date. SQLite jumps to the first shipped order dated 2024-06-01 or later and reads forward until the status changes: \`SEARCH orders USING INDEX idx_orders_status_date (status=? AND order_date>?)\`. It isn't a *covering* index for this query because \`customer_id\` isn't in it, so each matching row is fetched from the table; select only \`id\` (the rowid, which every index entry carries) and the plan says COVERING.

The reversed index, \`(order_date, status)\`, can only use the date range; within that range the statuses are mixed, so every row from June onwards must be checked. Two separate single-column indexes don't combine either: SQLite picks one of them per table in a query.`,
    difficulty: 'medium',
    wrongAnswers: [
      'CREATE INDEX idx_orders_status_date ON orders(order_date, status);',
      'CREATE INDEX idx_orders_status ON orders(status); CREATE INDEX idx_orders_date ON orders(order_date);',
      'CREATE INDEX idx_orders_status_date ON orders(status);',
      'CREATE UNIQUE INDEX idx_orders_status_date ON orders(status, order_date);',
    ],
  },
  {
    id: 'c10-partial-index',
    title: 'A tiny index for pending orders',
    prompt: `Only 4 of the 220 orders are pending, but the warehouse dashboard asks for them constantly:

\`\`\`sql
SELECT id, order_date FROM orders WHERE status = 'pending' ORDER BY order_date;
\`\`\`

Create a **partial index** named \`idx_orders_pending\` on \`orders(order_date)\` that contains **only** the pending orders. Use exactly the condition \`status = 'pending'\`.`,
    dataset: 'bookstore',
    solution: `CREATE INDEX idx_orders_pending ON orders(order_date) WHERE status = 'pending';`,
    check: {
      kind: 'state',
      probes: [
        {
          sql: `SELECT name, "unique", partial FROM pragma_index_list('orders') ORDER BY name`,
          label: 'orders has one partial index named idx_orders_pending',
        },
        {
          sql: `SELECT seqno, name FROM pragma_index_info('idx_orders_pending') ORDER BY seqno`,
          label: 'idx_orders_pending indexes order_date',
        },
        { sql: partialWhere('idx_orders_pending'), label: "the index only contains rows WHERE status = 'pending'" },
      ],
    },
    hints: [
      'A partial index is an ordinary CREATE INDEX with a WHERE clause at the end.',
      'Index the column you sort by (`order_date`) and put the filter (`status = \'pending\'`) in the WHERE clause.',
      'CREATE INDEX idx_orders_pending ON orders(___) WHERE ___;',
    ],
    explanation: `The index holds just four entries, already in date order, so the dashboard query reads it from start to finish without touching the table or sorting. Inserts and updates of non-pending orders don't touch the index at all, so it costs almost nothing to maintain.

The planner uses a partial index only when it can prove the query's WHERE clause implies the index's condition. \`WHERE status = 'pending'\` matches exactly; a query for shipped orders ignores it. An index on \`status\` instead would include all 220 rows and still need a sort by date.`,
    difficulty: 'medium',
    wrongAnswers: [
      'CREATE INDEX idx_orders_pending ON orders(order_date);',
      "CREATE INDEX idx_orders_pending ON orders(status) WHERE status = 'pending';",
      "CREATE INDEX idx_orders_pending ON orders(order_date) WHERE status = 'shipped';",
    ],
  },

  // ── Lesson 3: transactions ──────────────────────────────────────────────
  {
    id: 'c10-cancel-order',
    title: 'Cancel an order safely',
    prompt: `Customer 35 phoned to cancel their pending order **193**. As **one transaction**:

1. set the order's \`status\` to \`'cancelled'\`, and
2. put every copy on the order's lines back into stock: each book's \`stock\` goes up by the \`quantity\` on its line in \`order_items\`.

Keep the order lines themselves (finance needs them), and don't change anything else.`,
    dataset: 'bookstore',
    solution: `BEGIN;

UPDATE books
SET stock = stock + (SELECT SUM(oi.quantity)
                     FROM order_items oi
                     WHERE oi.order_id = 193 AND oi.book_id = books.id)
WHERE id IN (SELECT book_id FROM order_items WHERE order_id = 193);

UPDATE orders SET status = 'cancelled' WHERE id = 193;

COMMIT;`,
    check: {
      kind: 'state',
      probes: [
        { sql: 'SELECT id, status FROM orders WHERE id = 193', label: 'order 193 is cancelled' },
        { sql: 'SELECT status, COUNT(*) FROM orders GROUP BY status ORDER BY status', label: 'no other order changed status' },
        { sql: 'SELECT id, stock FROM books ORDER BY id', label: "the order's copies are back in stock, and no other book changed" },
        { sql: 'SELECT book_id, quantity FROM order_items WHERE order_id = 193 ORDER BY book_id', label: 'the order lines are kept' },
      ],
    },
    hints: [
      'Two UPDATEs inside BEGIN ... COMMIT: one on `orders`, one on `books`. Look at order 193\'s lines first with a SELECT.',
      'The books UPDATE must touch only the books on order 193 (`WHERE id IN (SELECT book_id FROM order_items WHERE order_id = 193)`) and add each line\'s quantity — a correlated subquery can fetch it.',
      `BEGIN;
UPDATE books SET stock = stock + (SELECT SUM(oi.quantity) FROM order_items oi WHERE oi.order_id = 193 AND oi.book_id = ___) WHERE id IN (___);
UPDATE orders SET status = ___ WHERE id = 193;
COMMIT;`,
    ],
    explanation: `Order 193 has two lines: 3 copies of book 13 and 2 of book 37. The two UPDATEs belong together: if the status changed but the restock failed (or the other way round), the stock figures would silently drift from reality. The transaction makes them one unit.

Hard-coding \`stock + 3 WHERE id = 13\` and \`stock + 2 WHERE id = 37\` gives the same result here, but the subquery version works for any order. Watch the WHERE on the books UPDATE: without it, the subquery returns NULL for every other book, \`stock + NULL\` is NULL, and the NOT NULL constraint rejects the whole statement — a lucky save. Without such a constraint, you'd have wiped 58 stock levels.`,
    difficulty: 'medium',
    wrongAnswers: [
      "UPDATE orders SET status = 'cancelled' WHERE id = 193;",
      "BEGIN; UPDATE books SET stock = stock + 1 WHERE id IN (SELECT book_id FROM order_items WHERE order_id = 193); UPDATE orders SET status = 'cancelled' WHERE id = 193; COMMIT;",
      "BEGIN; UPDATE books SET stock = stock + (SELECT SUM(oi.quantity) FROM order_items oi WHERE oi.order_id = 193 AND oi.book_id = books.id) WHERE id IN (SELECT book_id FROM order_items WHERE order_id = 193); UPDATE orders SET status = 'cancelled' WHERE id = 193; ROLLBACK;",
      "BEGIN; UPDATE books SET stock = stock + (SELECT SUM(oi.quantity) FROM order_items oi WHERE oi.order_id = 193 AND oi.book_id = books.id) WHERE id IN (SELECT book_id FROM order_items WHERE order_id = 193); UPDATE orders SET status = 'cancelled' WHERE id = 193; DELETE FROM order_items WHERE order_id = 193; COMMIT;",
    ],
  },

  // ── Lesson 4: triggers ──────────────────────────────────────────────────
  {
    id: 'c10-final-delivered',
    title: 'Delivered means delivered',
    prompt: `Business rule: **a delivered order is final**. Create a trigger on \`orders\` that rejects any UPDATE which changes the \`status\` of an order whose current status is \`'delivered'\`, using \`RAISE(ABORT, 'delivered orders are final')\`.

Everything else must keep working: other columns of delivered orders can still be updated, and orders that aren't delivered can still change status.`,
    dataset: 'bookstore',
    solution: `CREATE TRIGGER trg_orders_delivered_final
BEFORE UPDATE OF status ON orders
FOR EACH ROW
WHEN OLD.status = 'delivered' AND NEW.status <> 'delivered'
BEGIN
  SELECT RAISE(ABORT, 'delivered orders are final');
END;`,
    check: {
      kind: 'state',
      probes: [
        { sql: "UPDATE orders SET status = 'shipped' WHERE id = 151", label: 'a pending order can still be shipped' },
        { sql: 'UPDATE orders SET employee_id = 2 WHERE id = 1', label: 'other columns of a delivered order can still be updated' },
        { sql: 'SELECT id, status, employee_id FROM orders WHERE id IN (1, 151) ORDER BY id', label: 'the allowed updates were applied' },
        { sql: "UPDATE orders SET status = 'cancelled' WHERE id = 1", label: 'a delivered order cannot be cancelled' },
        { sql: "UPDATE orders SET status = 'pending' WHERE id = 2", label: 'a delivered order cannot go back to pending' },
        { sql: 'SELECT id, status FROM orders WHERE id IN (1, 2) ORDER BY id', label: 'delivered orders kept their status' },
      ],
    },
    hints: [
      'The rule depends on the value *before* the change, so it needs a trigger that can see `OLD`. Fire it BEFORE the update so it can veto it.',
      '`BEFORE UPDATE OF status ON orders`, with a WHEN clause that checks `OLD.status` and `NEW.status`, and a body that calls RAISE.',
      `CREATE TRIGGER trg_orders_delivered_final
BEFORE UPDATE OF ___ ON orders
WHEN OLD.status = ___ AND NEW.status <> ___
BEGIN
  SELECT RAISE(ABORT, 'delivered orders are final');
END;`,
    ],
    explanation: `\`UPDATE OF status\` makes the trigger ignore updates that don't mention \`status\`, and the WHEN clause narrows it to real changes away from \`'delivered'\`. RAISE(ABORT) cancels the offending statement with a readable message, which your application can show to the user.

A CHECK constraint can't express this rule: it sees only the new row, not what the status *was*. Two common slips: checking only \`NEW.status = 'cancelled'\` (a delivered order could still be reset to pending), and leaving out both \`OF status\` and the NEW check, which blocks every update to delivered orders — including harmless ones like reassigning the employee.`,
    difficulty: 'medium',
    wrongAnswers: [
      "CREATE TRIGGER t BEFORE UPDATE OF status ON orders WHEN OLD.status = 'delivered' AND NEW.status = 'cancelled' BEGIN SELECT RAISE(ABORT, 'delivered orders are final'); END;",
      "CREATE TRIGGER t BEFORE UPDATE ON orders WHEN OLD.status = 'delivered' BEGIN SELECT RAISE(ABORT, 'delivered orders are final'); END;",
      "CREATE TRIGGER t BEFORE UPDATE OF status ON orders WHEN NEW.status = 'delivered' BEGIN SELECT RAISE(ABORT, 'delivered orders are final'); END;",
    ],
  },
  {
    id: 'c10-stock-trigger',
    title: 'Stock that updates itself',
    prompt: `Create a trigger that keeps \`books.stock\` in step with sales: **after** a row is inserted into \`order_items\`, reduce the \`stock\` of that line's book by the line's \`quantity\`.

You don't need to handle updates or deletes of order lines. Thanks to the existing \`CHECK (stock >= 0)\` on \`books\`, selling more copies than are in stock will then be rejected automatically.`,
    dataset: 'bookstore',
    solution: `CREATE TRIGGER trg_order_items_reduce_stock
AFTER INSERT ON order_items
FOR EACH ROW
BEGIN
  UPDATE books SET stock = stock - NEW.quantity WHERE id = NEW.book_id;
END;`,
    check: {
      kind: 'state',
      probes: [
        { sql: 'INSERT INTO order_items (order_id, book_id, quantity, unit_price) VALUES (151, 1, 2, 18.99)', label: 'inserting an order line succeeds' },
        { sql: 'INSERT INTO order_items (order_id, book_id, quantity, unit_price) VALUES (151, 2, 5, 16.99)', label: 'inserting a second order line succeeds' },
        { sql: 'SELECT id, stock FROM books WHERE id IN (1, 2, 3) ORDER BY id', label: "each line reduced its own book's stock by its quantity" },
        { sql: 'INSERT INTO order_items (order_id, book_id, quantity, unit_price) VALUES (151, 3, 2, 16.99)', label: 'selling more copies than are in stock is rejected' },
        {
          sql: 'SELECT (SELECT COUNT(*) FROM order_items) AS lines, (SELECT SUM(stock) FROM books) AS total_stock',
          label: 'the rejected line was not saved and no other stock changed',
        },
      ],
    },
    hints: [
      'This reacts to a new row in `order_items`, after it is added, and changes a *different* table.',
      '`AFTER INSERT ON order_items`; in the body, `NEW.quantity` and `NEW.book_id` describe the inserted line.',
      `CREATE TRIGGER trg_order_items_reduce_stock
AFTER INSERT ON order_items
BEGIN
  UPDATE books SET stock = stock - ___ WHERE id = ___;
END;`,
    ],
    explanation: `For each inserted line, the trigger subtracts \`NEW.quantity\` from the matching book. When that would make stock negative, the CHECK constraint fails *inside* the trigger, and SQLite undoes the whole INSERT statement — line and stock change together. Constraint and trigger cooperate: the trigger keeps the number right, the constraint keeps it valid.

A complete solution would also need UPDATE and DELETE triggers on \`order_items\` (a changed quantity, a removed line), and cancelled orders would need a restock — exactly why derived values maintained by triggers need careful design. Forgetting \`WHERE id = NEW.book_id\` would reduce *every* book's stock.`,
    difficulty: 'medium',
    wrongAnswers: [
      'CREATE TRIGGER t AFTER INSERT ON order_items BEGIN UPDATE books SET stock = stock + NEW.quantity WHERE id = NEW.book_id; END;',
      'CREATE TRIGGER t AFTER DELETE ON order_items BEGIN UPDATE books SET stock = stock - OLD.quantity WHERE id = OLD.book_id; END;',
      'CREATE TRIGGER t AFTER INSERT ON order_items BEGIN UPDATE books SET stock = stock - NEW.quantity; END;',
      'CREATE TRIGGER t AFTER INSERT ON order_items BEGIN UPDATE books SET stock = stock - 1 WHERE id = NEW.book_id; END;',
    ],
  },

  // ── Lesson 5: query optimisation ────────────────────────────────────────
  {
    id: 'c10-no-fanout',
    title: 'Orders and reviews, counted correctly',
    prompt: `For every customer whose \`country\` is \`'UK'\`, show:

- \`id\`, \`first_name\`, \`last_name\`
- \`order_count\` — how many orders they have placed (any status)
- \`review_count\` — how many reviews they have written

Customers with no orders or no reviews must still appear, with \`0\` (not NULL). Sort by \`id\`.`,
    dataset: 'bookstore',
    solution: `SELECT c.id,
       c.first_name,
       c.last_name,
       COALESCE(o.n, 0) AS order_count,
       COALESCE(r.n, 0) AS review_count
FROM customers c
LEFT JOIN (SELECT customer_id, COUNT(*) AS n FROM orders  GROUP BY customer_id) o
       ON o.customer_id = c.id
LEFT JOIN (SELECT customer_id, COUNT(*) AS n FROM reviews GROUP BY customer_id) r
       ON r.customer_id = c.id
WHERE c.country = 'UK'
ORDER BY c.id;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Joining customers to orders *and* reviews at once multiplies rows (orders × reviews). Count each table on its own first.',
      'Aggregate `orders` and `reviews` by `customer_id` in two subqueries (or CTEs), LEFT JOIN both to `customers`, and turn missing counts into 0 with COALESCE.',
      `SELECT c.id, c.first_name, c.last_name, COALESCE(o.n, 0) AS order_count, COALESCE(r.n, 0) AS review_count
FROM customers c
LEFT JOIN (SELECT customer_id, COUNT(*) AS n FROM orders GROUP BY ___) o ON ___
LEFT JOIN (SELECT ___) r ON ___
WHERE c.country = 'UK' ORDER BY c.id;`,
    ],
    explanation: `Pre-aggregating gives each subquery one row per customer, so the joins can't multiply anything. With both tables joined directly, Nina Muller (15 orders, 6 reviews) produces 90 combined rows, and both counts come out as 90.

\`COUNT(DISTINCT o.id)\` and \`COUNT(DISTINCT r.id)\` over the direct join also give the right numbers, and a correlated subquery per column (\`(SELECT COUNT(*) FROM orders WHERE customer_id = c.id)\`) is another correct style. But the DISTINCT version still builds the multiplied rows first, and it can't rescue a SUM. COALESCE matters too: a LEFT JOIN with no match yields NULL, and "NULL orders" isn't the same as zero.`,
    difficulty: 'medium',
    wrongAnswers: [
      "SELECT c.id, c.first_name, c.last_name, COUNT(o.id) AS order_count, COUNT(r.id) AS review_count FROM customers c LEFT JOIN orders o ON o.customer_id = c.id LEFT JOIN reviews r ON r.customer_id = c.id WHERE c.country = 'UK' GROUP BY c.id ORDER BY c.id;",
      "SELECT c.id, c.first_name, c.last_name, o.n AS order_count, r.n AS review_count FROM customers c LEFT JOIN (SELECT customer_id, COUNT(*) AS n FROM orders GROUP BY customer_id) o ON o.customer_id = c.id LEFT JOIN (SELECT customer_id, COUNT(*) AS n FROM reviews GROUP BY customer_id) r ON r.customer_id = c.id WHERE c.country = 'UK' ORDER BY c.id;",
      "SELECT c.id, c.first_name, c.last_name, o.n AS order_count, r.n AS review_count FROM customers c JOIN (SELECT customer_id, COUNT(*) AS n FROM orders GROUP BY customer_id) o ON o.customer_id = c.id JOIN (SELECT customer_id, COUNT(*) AS n FROM reviews GROUP BY customer_id) r ON r.customer_id = c.id WHERE c.country = 'UK' ORDER BY c.id;",
    ],
  },
  {
    id: 'c10-keyset-page',
    title: 'The next page, without OFFSET',
    prompt: `The shop's "all books" page lists books **most expensive first**, and books with the same price by \`id\` ascending. It shows 8 books per page and uses keyset pagination.

The previous page ended with *The Transaction Log* (\`price\` 44.99, \`id\` 50). Write the query for the **next page**: return \`id\`, \`title\` and \`price\` of the next 8 books in that order. Don't use OFFSET — use the last book's price and id.`,
    dataset: 'bookstore',
    solution: `SELECT id, title, price
FROM books
WHERE price < 44.99
   OR (price = 44.99 AND id > 50)
ORDER BY price DESC, id
LIMIT 8;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'The next page starts right after (44.99, 50) in the order "price descending, then id ascending". Which rows come after it?',
      'Two kinds of row come later: books that are cheaper, and books at exactly 44.99 with a larger id. Combine them with OR.',
      'SELECT id, title, price FROM books WHERE price ___ 44.99 OR (price = 44.99 AND id ___ 50) ORDER BY price DESC, id LIMIT 8;',
    ],
    explanation: `Because the sort mixes directions — price descending, id ascending — "after the last row" means *lower* price, or the *same* price with a *higher* id. That's why the row-value shortcut \`(price, id) < (44.99, 50)\` is wrong here: it compares both parts in the same direction and returns the 44.99 books with *smaller* ids, which were on the previous page.

\`WHERE price < 44.99\` alone skips *Statistics for Skeptics* (44.99, id 52), the classic keyset bug when the sort key isn't unique. An index on \`(price DESC, id)\` would let SQLite start reading exactly at the right spot, however deep the page.`,
    difficulty: 'medium',
    wrongAnswers: [
      'SELECT id, title, price FROM books WHERE price < 44.99 ORDER BY price DESC, id LIMIT 8;',
      'SELECT id, title, price FROM books WHERE (price, id) < (44.99, 50) ORDER BY price DESC, id LIMIT 8;',
      'SELECT id, title, price FROM books WHERE price <= 44.99 AND id > 50 ORDER BY price DESC, id LIMIT 8;',
      'SELECT id, title, price FROM books WHERE id > 50 ORDER BY price DESC, id LIMIT 8;',
    ],
  },

  // ── Lesson 6: interview patterns ────────────────────────────────────────
  {
    id: 'c10-second-highest-price',
    title: 'Second-highest price per category',
    prompt: `For each category that has books, find its **second-highest distinct price**. If the two most expensive books in a category cost the same, the second-highest price is the next *lower* price.

Return \`category\` (the category name) and \`second_price\` — exactly one row per category — sorted by \`category\`.`,
    dataset: 'bookstore',
    solution: `WITH levels AS (
  SELECT c.name AS category,
         b.price,
         DENSE_RANK() OVER (PARTITION BY b.category_id ORDER BY b.price DESC) AS price_level
  FROM books b
  JOIN categories c ON c.id = b.category_id
)
SELECT DISTINCT category, price AS second_price
FROM levels
WHERE price_level = 2
ORDER BY category;`,
    check: { kind: 'result', ordered: true },
    hints: [
      '"Distinct price levels" within each category is what DENSE_RANK numbers.',
      'Rank prices per category with DENSE_RANK in a CTE and keep level 2. Several books can share that price, so remove duplicate rows.',
      'WITH levels AS (SELECT c.name AS category, b.price, DENSE_RANK() OVER (PARTITION BY ___ ORDER BY ___) AS price_level FROM books b JOIN categories c ON ___) SELECT ___ category, price AS second_price FROM levels WHERE ___ ORDER BY category;',
    ],
    explanation: `DENSE_RANK gives every book at the top price level 1 and the next price level 2, so ties at the top don't push the second price out (Databases has two books at 49.99; its second price is 44.99). Biography has two books at 24.99 on level 2, which is why DISTINCT is needed.

ROW_NUMBER = 2 would return the top price again whenever the top is tied, and RANK = 2 would return nothing for those categories. A correlated alternative also works: \`MAX(price)\` among books cheaper than the category's maximum, grouped by category.`,
    difficulty: 'medium',
    wrongAnswers: [
      'WITH levels AS (SELECT c.name AS category, b.price, ROW_NUMBER() OVER (PARTITION BY b.category_id ORDER BY b.price DESC, b.id) AS price_level FROM books b JOIN categories c ON c.id = b.category_id) SELECT DISTINCT category, price AS second_price FROM levels WHERE price_level = 2 ORDER BY category;',
      'WITH levels AS (SELECT c.name AS category, b.price, RANK() OVER (PARTITION BY b.category_id ORDER BY b.price DESC) AS price_level FROM books b JOIN categories c ON c.id = b.category_id) SELECT DISTINCT category, price AS second_price FROM levels WHERE price_level = 2 ORDER BY category;',
      'WITH levels AS (SELECT c.name AS category, b.price, DENSE_RANK() OVER (PARTITION BY b.category_id ORDER BY b.price DESC) AS price_level FROM books b JOIN categories c ON c.id = b.category_id) SELECT category, price AS second_price FROM levels WHERE price_level = 2 ORDER BY category;',
    ],
  },
  {
    id: 'c10-bought-x-not-y',
    title: 'Programmers who skipped Data Science',
    prompt: `Marketing wants to suggest Data Science books to programmers who haven't tried one yet. Find the customers who bought at least one book in the **Programming** category (\`category_id = 12\`; its Web Development subcategory doesn't count) but have **never** bought a book in the **Data Science** category (\`category_id = 14\`). Only count **non-cancelled** orders.

Return \`id\`, \`first_name\` and \`last_name\`, sorted by \`id\`.`,
    dataset: 'bookstore',
    solution: `SELECT c.id, c.first_name, c.last_name
FROM customers c
WHERE EXISTS (${ANTI_JOIN(12, true)})
  AND NOT EXISTS (${ANTI_JOIN(14, true)})
ORDER BY c.id;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'This is a question about each customer\'s whole purchase history: one thing must exist and another must not.',
      'Use `EXISTS (...)` for the Programming purchase and `NOT EXISTS (...)` for the Data Science one. Each subquery joins orders → order_items → books for the current customer.',
      `SELECT c.id, c.first_name, c.last_name FROM customers c
WHERE EXISTS (SELECT 1 FROM orders o JOIN order_items oi ON ___ JOIN books b ON ___ WHERE o.customer_id = c.id AND o.status <> 'cancelled' AND b.category_id = 12)
  AND NOT EXISTS (SELECT 1 FROM ___ WHERE ___ AND b.category_id = 14)
ORDER BY c.id;`,
    ],
    explanation: `The two subqueries ask independent questions about the same customer, which is exactly what "bought X but not Y" means. EXCEPT gives the same answer: the ids of customers who bought Programming, EXCEPT the ids of those who bought Data Science, joined back to \`customers\` for the names.

Filtering order lines with \`category_id = 12 AND category_id <> 14\` tests each *line*, so it returns everyone who bought a Programming book. And the cancelled-order rule matters: customers 19 and 38 only ever ordered Programming books in orders that were later cancelled, so they never actually bought one and don't belong on the list.`,
    difficulty: 'medium',
    wrongAnswers: [
      "SELECT DISTINCT c.id, c.first_name, c.last_name FROM customers c JOIN orders o ON o.customer_id = c.id JOIN order_items oi ON oi.order_id = o.id JOIN books b ON b.id = oi.book_id WHERE o.status <> 'cancelled' AND b.category_id = 12 AND b.category_id <> 14 ORDER BY c.id;",
      `SELECT c.id, c.first_name, c.last_name FROM customers c WHERE EXISTS (${ANTI_JOIN(12, false)}) AND NOT EXISTS (${ANTI_JOIN(14, false)}) ORDER BY c.id;`,
      `SELECT c.id, c.first_name, c.last_name FROM customers c WHERE EXISTS (${ANTI_JOIN(12, true)}) AND EXISTS (${ANTI_JOIN(14, true)}) ORDER BY c.id;`,
    ],
  },
];
