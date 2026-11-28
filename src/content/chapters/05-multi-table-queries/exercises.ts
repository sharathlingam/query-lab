import type { Exercise } from '../../types';

const ORDER_REPORT_SETUP = `CREATE TABLE order_report (
  line_id        INTEGER PRIMARY KEY,
  order_id       INTEGER NOT NULL,
  order_date     TEXT NOT NULL,
  customer_name  TEXT NOT NULL,
  customer_email TEXT,
  book_title     TEXT NOT NULL,
  book_price     REAL NOT NULL,
  quantity       INTEGER NOT NULL
);
INSERT INTO order_report VALUES
  (1, 101, '2024-03-04', 'Ava Brown',   'ava.brown@example.com',   'Neon Tide',              14.99, 1),
  (2, 101, '2024-03-04', 'Ava Brown',   'ava.brown@example.com',   'Rust Planet',             9.99, 2),
  (3, 102, '2024-03-09', 'Liam Tanaka', 'liam.tanaka@example.com', 'Neon Tide',              14.99, 1),
  (4, 103, '2024-05-21', 'Ava Brown',   'ava.brown@exmaple.com',   'Indexes Explained',      49.99, 1),
  (5, 104, '2024-06-02', 'Zoe Smith',   'zoe.smith@example.com',   'The Ember Crown',        14.99, 1),
  (6, 105, '2024-07-15', 'Ava Brown',   'ava.brown@example.com',   'SQL from the Ground Up', 39.99, 1);`;

const ORPHAN_SETUP = `PRAGMA foreign_keys = OFF;
INSERT INTO order_items (id, order_id, book_id, quantity, unit_price) VALUES
  (375, 12, 61, 1, 19.99),
  (376, 40, 75, 2, 9.99),
  (377, 300, 5, 1, 12.99),
  (378, 301, 64, 1, 24.99);
PRAGMA foreign_keys = ON;`;

export const exercises: Exercise[] = [
  {
    id: 'c5-fix-update-anomaly',
    title: 'Chase every copy',
    prompt: `The table \`order_report\` (already created for you) is a denormalised export: every order line repeats the customer's name and email.

Ava Brown has a new email address: \`ava.brown@mail.example\`. Update \`order_report\` so that **every** row for Ava Brown shows the new address. No other customer's rows may change.

Look at the data first (\`SELECT * FROM order_report;\`) — one of her copies has already drifted.`,
    dataset: 'empty',
    setup: ORDER_REPORT_SETUP,
    solution: `UPDATE order_report
SET customer_email = 'ava.brown@mail.example'
WHERE customer_name = 'Ava Brown';`,
    check: {
      kind: 'state',
      probes: [
        {
          sql: 'SELECT line_id, customer_name, customer_email FROM order_report ORDER BY line_id',
          label: "all of Ava Brown's rows have the new email, and nobody else's changed",
        },
      ],
    },
    hints: [
      'Ava appears on several rows, and one of them has a misspelled old email. What value do all of her rows have in common?',
      'Identify her rows by `customer_name`, not by the old email or by one order id.',
      "UPDATE order_report SET customer_email = '___' WHERE customer_name = '___';",
    ],
    explanation: `Filtering on the old email (\`WHERE customer_email = 'ava.brown@example.com'\`) misses line 4, where the copy had already drifted to a typo. That's the update anomaly in action: once copies disagree, you can't even find them all reliably. Even the name is a weak handle: a second customer called Ava Brown would be overwritten too.

In the normalised bookstore, the same change is \`UPDATE customers SET email = '...' WHERE id = 30;\` — one row, found by its key, and every order sees the new value through the relationship.`,
    difficulty: 'easy',
    wrongAnswers: [
      "UPDATE order_report SET customer_email = 'ava.brown@mail.example' WHERE customer_email = 'ava.brown@example.com';",
      "UPDATE order_report SET customer_email = 'ava.brown@mail.example' WHERE order_id = 101;",
      "UPDATE order_report SET customer_email = 'ava.brown@mail.example';",
    ],
  },
  {
    id: 'c5-author-profiles',
    title: 'One profile per author',
    prompt: `The shop wants to store a biography and website for *some* authors. Build it as a **one-to-one** table next to \`authors\`.

Create \`author_profiles\` with these columns, in this order:

- \`author_id\` — \`INTEGER\`, the table's **primary key**, and a foreign key to \`authors(id)\`
- \`bio\` — \`TEXT\`, required (\`NOT NULL\`)
- \`website\` — \`TEXT\`, optional

Then add a profile for author 3 (Priya Raman) with the bio \`Database educator and former DBA.\` and no website.`,
    dataset: 'bookstore',
    solution: `CREATE TABLE author_profiles (
  author_id INTEGER PRIMARY KEY REFERENCES authors(id),
  bio       TEXT NOT NULL,
  website   TEXT
);
INSERT INTO author_profiles (author_id, bio)
VALUES (3, 'Database educator and former DBA.');`,
    check: {
      kind: 'state',
      probes: [
        {
          sql: "SELECT name, pk FROM pragma_table_info('author_profiles') ORDER BY cid",
          label: 'author_profiles has columns author_id (primary key), bio, website',
        },
        { sql: 'SELECT author_id, bio, website FROM author_profiles ORDER BY author_id', label: 'Priya Raman (author 3) has her profile' },
        {
          sql: "INSERT INTO author_profiles (author_id, bio) VALUES (5, 'Writes science fiction.')",
          label: 'a profile for another existing author is accepted',
        },
        {
          sql: "INSERT INTO author_profiles (author_id, bio) VALUES (3, 'A second profile')",
          label: 'an author can have only one profile (one-to-one)',
        },
        {
          sql: "INSERT INTO author_profiles (author_id, bio) VALUES (999, 'Nobody')",
          label: 'author_id must match an existing author (foreign key)',
        },
        { sql: 'INSERT INTO author_profiles (author_id, bio) VALUES (6, NULL)', label: 'bio is required (NOT NULL)' },
      ],
    },
    hints: [
      'A one-to-one table is a one-to-many whose foreign key can\'t repeat. Making the foreign key the primary key does both jobs at once.',
      'On the `author_id` column, combine `PRIMARY KEY` with `REFERENCES authors(id)`. Then a normal INSERT that lists only the columns you fill.',
      `CREATE TABLE author_profiles (author_id INTEGER PRIMARY KEY REFERENCES ___(___), bio TEXT ___, website TEXT);
INSERT INTO author_profiles (author_id, bio) VALUES (3, '___');`,
    ],
    explanation: `Because \`author_id\` is both the primary key and a foreign key, each profile must belong to a real author (the foreign key) and no author can have two profiles (the primary key). That's exactly "at most one on each side".

A common alternative is a separate \`id\` primary key plus \`author_id INTEGER NOT NULL UNIQUE REFERENCES authors(id)\`. It enforces the same rule; using the foreign key as the primary key is simply shorter. Leave out the UNIQUE or PRIMARY KEY and you've built a one-to-many relationship by accident.`,
    difficulty: 'medium',
    wrongAnswers: [
      "CREATE TABLE author_profiles (author_id INTEGER PRIMARY KEY, bio TEXT NOT NULL, website TEXT); INSERT INTO author_profiles (author_id, bio) VALUES (3, 'Database educator and former DBA.');",
      "CREATE TABLE author_profiles (author_id INTEGER REFERENCES authors(id), bio TEXT NOT NULL, website TEXT); INSERT INTO author_profiles (author_id, bio) VALUES (3, 'Database educator and former DBA.');",
      "CREATE TABLE author_profiles (author_id INTEGER PRIMARY KEY REFERENCES authors(id), bio TEXT, website TEXT); INSERT INTO author_profiles (author_id, bio) VALUES (3, 'Database educator and former DBA.');",
    ],
  },
  {
    id: 'c5-book-tags',
    title: 'Tag the books',
    prompt: `A \`tags\` table already exists: \`1 = beginner-friendly\`, \`2 = bestseller\`, \`3 = reference\`.

Create the junction table \`book_tags\` that links \`books\` and \`tags\` (many-to-many), with columns in this order:

- \`book_id\` — \`INTEGER NOT NULL\`, foreign key to \`books(id)\`
- \`tag_id\` — \`INTEGER NOT NULL\`, foreign key to \`tags(id)\`
- the **pair** \`(book_id, tag_id)\` is the primary key

Then tag *SQL from the Ground Up* (book 47) as both beginner-friendly and bestseller.`,
    dataset: 'bookstore',
    setup: `CREATE TABLE tags (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE);
INSERT INTO tags (id, name) VALUES (1, 'beginner-friendly'), (2, 'bestseller'), (3, 'reference');`,
    solution: `CREATE TABLE book_tags (
  book_id INTEGER NOT NULL REFERENCES books(id),
  tag_id  INTEGER NOT NULL REFERENCES tags(id),
  PRIMARY KEY (book_id, tag_id)
);
INSERT INTO book_tags (book_id, tag_id) VALUES (47, 1), (47, 2);`,
    check: {
      kind: 'state',
      probes: [
        {
          sql: `SELECT name, "notnull", pk > 0 AS in_primary_key FROM pragma_table_info('book_tags') ORDER BY cid`,
          label: 'book_tags has book_id and tag_id, both NOT NULL, together forming the primary key',
        },
        { sql: 'SELECT book_id, tag_id FROM book_tags ORDER BY book_id, tag_id', label: 'book 47 is tagged with tags 1 and 2' },
        { sql: 'INSERT INTO book_tags (book_id, tag_id) VALUES (48, 3)', label: 'a new book/tag pair is accepted' },
        { sql: 'INSERT INTO book_tags (book_id, tag_id) VALUES (48, 1)', label: 'one book can carry several tags' },
        { sql: 'INSERT INTO book_tags (book_id, tag_id) VALUES (47, 3)', label: 'one tag can be on several books' },
        { sql: 'INSERT INTO book_tags (book_id, tag_id) VALUES (47, 1)', label: 'the same book/tag pair cannot be stored twice' },
        { sql: 'INSERT INTO book_tags (book_id, tag_id) VALUES (999, 1)', label: 'book_id must be an existing book (foreign key)' },
        { sql: 'INSERT INTO book_tags (book_id, tag_id) VALUES (47, 99)', label: 'tag_id must be an existing tag (foreign key)' },
      ],
    },
    hints: [
      'A junction table holds two foreign keys, one to each side. Its primary key is the combination of both.',
      'Use `REFERENCES books(id)` and `REFERENCES tags(id)` on the two columns, and a table-level `PRIMARY KEY (book_id, tag_id)` after them.',
      `CREATE TABLE book_tags (book_id INTEGER NOT NULL REFERENCES ___(id), tag_id INTEGER NOT NULL REFERENCES ___(id), PRIMARY KEY (___, ___));
INSERT INTO book_tags (book_id, tag_id) VALUES (47, 1), (47, 2);`,
    ],
    explanation: `The composite primary key is what makes this a proper many-to-many link: book 47 can have many tags, tag 2 can be on many books, but the same pair can't be stored twice. A primary key on \`book_id\` alone would allow only one tag per book (a one-to-many), and no primary key at all would let duplicates in.

The two foreign keys stop tags from pointing at books or tags that don't exist. In the next lesson you'll join \`book_tags\` to both sides to show titles and tag names instead of ids.`,
    difficulty: 'medium',
    wrongAnswers: [
      'CREATE TABLE book_tags (book_id INTEGER NOT NULL REFERENCES books(id), tag_id INTEGER NOT NULL REFERENCES tags(id)); INSERT INTO book_tags (book_id, tag_id) VALUES (47, 1), (47, 2);',
      'CREATE TABLE book_tags (book_id INTEGER NOT NULL, tag_id INTEGER NOT NULL, PRIMARY KEY (book_id, tag_id)); INSERT INTO book_tags (book_id, tag_id) VALUES (47, 1), (47, 2);',
      'CREATE TABLE book_tags (book_id INTEGER NOT NULL REFERENCES books(id), tag_id INTEGER NOT NULL REFERENCES tags(id), PRIMARY KEY (book_id)); INSERT INTO book_tags (book_id, tag_id) VALUES (47, 1);',
    ],
  },
  {
    id: 'c5-order-contents',
    title: "What's in order 214?",
    prompt: `A customer calls about order **214**. List each line of that order with:

1. the book's \`title\`
2. the author's \`name\`
3. the line's \`quantity\`
4. the line's \`unit_price\`

Sort by title.`,
    dataset: 'bookstore',
    solution: `SELECT b.title, a.name, oi.quantity, oi.unit_price
FROM order_items oi
JOIN books b   ON b.id = oi.book_id
JOIN authors a ON a.id = b.author_id
WHERE oi.order_id = 214
ORDER BY b.title;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Follow the foreign keys: order lines point at books, and books point at authors.',
      'Start FROM `order_items`, JOIN `books` on the line\'s `book_id`, then JOIN `authors` on the book\'s `author_id`. Filter on `order_id`.',
      `SELECT b.title, a.name, oi.quantity, oi.unit_price
FROM order_items oi
JOIN books b ON b.id = oi.___
JOIN authors a ON a.id = b.___
WHERE oi.order_id = 214
ORDER BY ___;`,
    ],
    explanation: `Each JOIN follows one foreign key: \`order_items.book_id → books.id\`, then \`books.author_id → authors.id\`. You don't need the \`orders\` table at all, because \`order_items.order_id\` already tells you which order a line belongs to.

The classic slip is joining on the wrong pair of columns, such as \`a.id = b.id\` (book id against author id). It still runs, and returns confident nonsense or silently drops rows, so always check that each ON connects a foreign key to the primary key it points at.`,
    difficulty: 'easy',
    wrongAnswers: [
      'SELECT b.title, a.name, oi.quantity, oi.unit_price FROM order_items oi JOIN books b ON b.id = oi.book_id JOIN authors a ON a.id = b.id WHERE oi.order_id = 214 ORDER BY b.title;',
      'SELECT b.title, a.name, oi.quantity, oi.unit_price FROM order_items oi JOIN books b ON b.id = oi.id JOIN authors a ON a.id = b.author_id WHERE oi.order_id = 214 ORDER BY b.title;',
      'SELECT b.title, a.name, oi.quantity, oi.unit_price FROM order_items oi JOIN books b ON b.id = oi.book_id JOIN authors a ON a.id = b.author_id WHERE oi.id = 214 ORDER BY b.title;',
    ],
  },
  {
    id: 'c5-austin-cancellations',
    title: 'Cancellations in Austin',
    prompt: `The Austin store manager wants to call every local customer about cancelled orders. List **every customer whose city is Austin**, together with the id of each **cancelled** order they placed. Customers with no cancelled orders must still appear once, with \`NULL\` as the order id.

Columns: \`first_name\`, \`last_name\`, the order \`id\`. Sort by last name, then first name, then order id.`,
    dataset: 'bookstore',
    solution: `SELECT c.first_name, c.last_name, o.id AS order_id
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id AND o.status = 'cancelled'
WHERE c.city = 'Austin'
ORDER BY c.last_name, c.first_name, o.id;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Customers without a cancelled order must survive, so this needs an outer join from `customers` to `orders`.',
      'The status test decides which orders count as a match, so it belongs in the ON clause. The city test decides which customers you want, so it belongs in WHERE.',
      `SELECT c.first_name, c.last_name, o.id
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id AND ___
WHERE ___
ORDER BY c.last_name, c.first_name, o.id;`,
    ],
    explanation: `Putting \`o.status = 'cancelled'\` in WHERE looks equivalent but isn't: the join runs first, customers with no cancelled orders get NULL-padded rows, and then \`NULL = 'cancelled'\` throws them away. You'd lose Ava Brown, Ethan Silva and Ravi Smith, the customers with nothing to discuss, which is exactly the "turns LEFT into INNER" trap.

Inside ON, the condition only narrows which orders are allowed to match. Every Austin customer is still kept by the LEFT JOIN.`,
    difficulty: 'medium',
    wrongAnswers: [
      "SELECT c.first_name, c.last_name, o.id FROM customers c LEFT JOIN orders o ON o.customer_id = c.id WHERE c.city = 'Austin' AND o.status = 'cancelled' ORDER BY c.last_name, c.first_name, o.id;",
      "SELECT c.first_name, c.last_name, o.id FROM customers c JOIN orders o ON o.customer_id = c.id AND o.status = 'cancelled' WHERE c.city = 'Austin' ORDER BY c.last_name, c.first_name, o.id;",
      "SELECT c.first_name, c.last_name, o.id FROM customers c LEFT JOIN orders o ON o.customer_id = c.id WHERE c.city = 'Austin' ORDER BY c.last_name, c.first_name, o.id;",
    ],
  },
  {
    id: 'c5-unsold-books',
    title: 'Books nobody bought',
    prompt: `Which books have **never appeared on any order line**? Return their \`id\` and \`title\`, sorted by id.`,
    dataset: 'bookstore',
    solution: `SELECT b.id, b.title
FROM books b
LEFT JOIN order_items oi ON oi.book_id = b.id
WHERE oi.id IS NULL
ORDER BY b.id;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'You want the books for which the join finds no partner: an anti-join.',
      'LEFT JOIN `order_items` to `books`, then keep only rows where the order line\'s primary key is NULL.',
      `SELECT b.id, b.title
FROM books b
LEFT JOIN order_items oi ON oi.book_id = b.id
WHERE oi.___ IS NULL
ORDER BY b.id;`,
    ],
    explanation: `For a book that was never ordered, the LEFT JOIN produces one row whose \`order_items\` columns are all NULL, including \`oi.id\`, which can never be NULL in a real order line. Testing it with \`IS NULL\` keeps exactly those books.

An INNER JOIN can't work here: it removes the unmatched books before WHERE ever sees them. And \`= NULL\` is never true, so it returns nothing. Six books qualify, which might be worth a promotion, or a clearance sale.`,
    difficulty: 'easy',
    wrongAnswers: [
      'SELECT b.id, b.title FROM books b JOIN order_items oi ON oi.book_id = b.id WHERE oi.id IS NULL ORDER BY b.id;',
      'SELECT b.id, b.title FROM books b LEFT JOIN order_items oi ON oi.book_id = b.id WHERE oi.id = NULL ORDER BY b.id;',
      'SELECT DISTINCT b.id, b.title FROM books b LEFT JOIN order_items oi ON oi.book_id = b.id ORDER BY b.id;',
    ],
  },
  {
    id: 'c5-management-chain',
    title: 'Two levels up',
    prompt: `HR wants to see the reporting chain. For **every** employee, show:

1. the employee's \`name\`
2. their manager's name
3. their manager's manager's name

Use \`NULL\` where a level doesn't exist (the CEO has no manager; the CEO's direct reports have no manager's manager). Sort by the employee's name.`,
    dataset: 'bookstore',
    solution: `SELECT e.name, m.name AS manager, g.name AS managers_manager
FROM employees e
LEFT JOIN employees m ON m.id = e.manager_id
LEFT JOIN employees g ON g.id = m.manager_id
ORDER BY e.name;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'You need three copies of `employees`: the employee, the manager and the manager\'s manager. Give each an alias.',
      'Join the second copy on `e.manager_id`, and the third copy on the **manager\'s** `manager_id`. Both joins must keep rows without a match.',
      `SELECT e.name, m.name, g.name
FROM employees e
LEFT JOIN employees m ON m.id = e.___
LEFT JOIN employees g ON g.id = ___.manager_id
ORDER BY e.name;`,
    ],
    explanation: `Each LEFT JOIN climbs one level. The third copy connects to \`m\`, not to \`e\`: "g is m's manager". Joining it on \`e.manager_id\` just finds the employee's manager a second time.

Both joins must be LEFT. With an inner join on the second level, Martin Osei, Yuki Tanaka and Ben Carter (who report straight to the CEO) disappear, because their manager has no manager. To follow a hierarchy of unknown depth you'd use a recursive CTE, covered in the Subqueries and CTEs chapter.`,
    difficulty: 'medium',
    wrongAnswers: [
      'SELECT e.name, m.name, g.name FROM employees e LEFT JOIN employees m ON m.id = e.manager_id JOIN employees g ON g.id = m.manager_id ORDER BY e.name;',
      'SELECT e.name, m.name, g.name FROM employees e LEFT JOIN employees m ON m.id = e.manager_id LEFT JOIN employees g ON g.id = e.manager_id ORDER BY e.name;',
      'SELECT e.name, m.name, g.name FROM employees e JOIN employees m ON m.id = e.manager_id JOIN employees g ON g.id = m.manager_id ORDER BY e.name;',
    ],
  },
  {
    id: 'c5-referral-date-check',
    title: 'Referred before the referrer?',
    prompt: `A referrer should have joined the shop **before** the customer they referred. Find the referrals where that's not true: customers whose \`joined_at\` date is **earlier** than their referrer's.

Columns, in order: the customer's \`first_name\`, \`last_name\`, \`joined_at\`, then the referrer's \`first_name\`, \`last_name\`, \`joined_at\`. Sort by the customer's \`joined_at\`.`,
    dataset: 'bookstore',
    solution: `SELECT c.first_name, c.last_name, c.joined_at,
       r.first_name, r.last_name, r.joined_at
FROM customers c
JOIN customers r ON r.id = c.referred_by
WHERE c.joined_at < r.joined_at
ORDER BY c.joined_at;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Join `customers` to itself: one copy for the referred customer, one for the referrer.',
      'The referrer is the row whose `id` equals the customer\'s `referred_by`. Then compare the two `joined_at` columns in WHERE.',
      `SELECT c.first_name, c.last_name, c.joined_at, r.first_name, r.last_name, r.joined_at
FROM customers c
JOIN customers r ON r.id = c.___
WHERE c.joined_at ___ r.joined_at
ORDER BY c.joined_at;`,
    ],
    explanation: `Once the two copies are side by side, comparing them is ordinary WHERE logic. ISO dates (\`YYYY-MM-DD\`) compare correctly as text, so \`<\` means "earlier".

Three referrals fail the check, a data-quality problem worth raising (perhaps the referral was recorded against the wrong customer). Self-joins are a quick way to audit rules like this that compare a row with a related row in the same table.`,
    difficulty: 'medium',
    wrongAnswers: [
      'SELECT c.first_name, c.last_name, c.joined_at, r.first_name, r.last_name, r.joined_at FROM customers c JOIN customers r ON r.id = c.referred_by WHERE c.joined_at > r.joined_at ORDER BY c.joined_at;',
      'SELECT c.first_name, c.last_name, c.joined_at, r.first_name, r.last_name, r.joined_at FROM customers c JOIN customers r ON r.referred_by = c.id WHERE c.joined_at < r.joined_at ORDER BY c.joined_at;',
    ],
  },
  {
    id: 'c5-wishlist-fk',
    title: 'Wishlists with rules',
    prompt: `Create a \`wishlist_items\` table with these columns, in order:

- \`customer_id\` — \`INTEGER NOT NULL\`, foreign key to \`customers(id)\`. When a customer is deleted, their wishlist items must be **deleted with them**.
- \`book_id\` — \`INTEGER NOT NULL\`, foreign key to \`books(id)\`. A book that is on anyone's wishlist must **not** be deletable (use \`RESTRICT\`).
- The primary key is the pair \`(customer_id, book_id)\`.

Then add three wishlist items: customer 49 wants books 1 and 57; customer 48 wants book 57.`,
    dataset: 'bookstore',
    solution: `CREATE TABLE wishlist_items (
  customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  book_id     INTEGER NOT NULL REFERENCES books(id) ON DELETE RESTRICT,
  PRIMARY KEY (customer_id, book_id)
);
INSERT INTO wishlist_items (customer_id, book_id) VALUES (49, 1), (49, 57), (48, 57);`,
    check: {
      kind: 'state',
      probes: [
        {
          sql: `SELECT name, "notnull", pk > 0 AS in_primary_key FROM pragma_table_info('wishlist_items') ORDER BY cid`,
          label: 'wishlist_items has customer_id and book_id, both NOT NULL, together the primary key',
        },
        { sql: 'SELECT customer_id, book_id FROM wishlist_items ORDER BY customer_id, book_id', label: 'the three wishlist items are stored' },
        {
          sql: `SELECT "table", "from", on_delete FROM pragma_foreign_key_list('wishlist_items') ORDER BY "from"`,
          label: 'customer_id references customers ON DELETE CASCADE; book_id references books ON DELETE RESTRICT',
        },
        { sql: 'INSERT INTO wishlist_items (customer_id, book_id) VALUES (999, 1)', label: 'customer_id must be an existing customer' },
        { sql: 'INSERT INTO wishlist_items (customer_id, book_id) VALUES (48, 999)', label: 'book_id must be an existing book' },
        { sql: 'DELETE FROM books WHERE id = 57', label: 'a book that is on a wishlist cannot be deleted' },
        { sql: 'DELETE FROM customers WHERE id = 49', label: 'deleting a customer is allowed' },
        {
          sql: 'SELECT customer_id, book_id FROM wishlist_items ORDER BY customer_id, book_id',
          label: "deleting customer 49 also deleted their wishlist items (CASCADE)",
        },
      ],
    },
    hints: [
      'Each foreign key gets its own `ON DELETE` action: one follows the parent, one blocks the delete.',
      'Write `REFERENCES customers(id) ON DELETE CASCADE` on `customer_id` and `REFERENCES books(id) ON DELETE RESTRICT` on `book_id`, then a table-level `PRIMARY KEY (customer_id, book_id)`.',
      `CREATE TABLE wishlist_items (
  customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE ___,
  book_id     INTEGER NOT NULL REFERENCES books(id) ON DELETE ___,
  PRIMARY KEY (customer_id, book_id)
);
INSERT INTO wishlist_items (customer_id, book_id) VALUES (49, 1), (49, 57), (48, 57);`,
    ],
    explanation: `A wishlist item is part of the customer: without the customer it means nothing, so CASCADE is the right policy. A book is different: if someone wants it, deleting it would silently break their list, so RESTRICT makes the database refuse.

Leaving out the action gives NO ACTION, which also refuses the delete; RESTRICT just checks immediately rather than at the end of the statement. Writing it explicitly documents the decision for the next person who reads the schema.`,
    difficulty: 'medium',
    wrongAnswers: [
      'CREATE TABLE wishlist_items (customer_id INTEGER NOT NULL REFERENCES customers(id), book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE RESTRICT, PRIMARY KEY (customer_id, book_id)); INSERT INTO wishlist_items (customer_id, book_id) VALUES (49, 1), (49, 57), (48, 57);',
      'CREATE TABLE wishlist_items (customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE, book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE, PRIMARY KEY (customer_id, book_id)); INSERT INTO wishlist_items (customer_id, book_id) VALUES (49, 1), (49, 57), (48, 57);',
      'CREATE TABLE wishlist_items (customer_id INTEGER NOT NULL, book_id INTEGER NOT NULL, PRIMARY KEY (customer_id, book_id)); INSERT INTO wishlist_items (customer_id, book_id) VALUES (49, 1), (49, 57), (48, 57);',
    ],
  },
  {
    id: 'c5-orphan-lines',
    title: 'Find the orphans',
    prompt: `An old import loaded a few order lines while foreign keys were switched off. Some of them point at an **order that doesn't exist**, some at a **book that doesn't exist**, and some at both.

Find every order line whose order **or** book is missing. Return the line's \`id\`, \`order_id\` and \`book_id\`, sorted by \`id\`.`,
    dataset: 'bookstore',
    setup: ORPHAN_SETUP,
    solution: `SELECT oi.id, oi.order_id, oi.book_id
FROM order_items oi
LEFT JOIN orders o ON o.id = oi.order_id
LEFT JOIN books b  ON b.id = oi.book_id
WHERE o.id IS NULL OR b.id IS NULL
ORDER BY oi.id;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'This is an anti-join, twice: one check against `orders` and one against `books`.',
      'LEFT JOIN both parent tables. A missing parent shows up as a NULL primary key on that side. A line is an orphan if **either** side is missing.',
      `SELECT oi.id, oi.order_id, oi.book_id
FROM order_items oi
LEFT JOIN orders o ON o.id = oi.order_id
LEFT JOIN books b  ON b.id = oi.book_id
WHERE o.id IS NULL ___ b.id IS NULL
ORDER BY oi.id;`,
    ],
    explanation: `Each LEFT JOIN keeps every order line and pads the parent's columns with NULL when the parent doesn't exist. \`OR\` catches lines missing either parent; \`AND\` would only find line 378, which is missing both.

\`PRAGMA foreign_key_check('order_items')\` finds the same rows, but it reports one row per broken foreign key, so line 378 appears twice, and it gives you a \`rowid\` rather than the columns you want. The anti-join lets you choose the output, and it works in every database.`,
    difficulty: 'medium',
    wrongAnswers: [
      'SELECT oi.id, oi.order_id, oi.book_id FROM order_items oi LEFT JOIN books b ON b.id = oi.book_id WHERE b.id IS NULL ORDER BY oi.id;',
      'SELECT oi.id, oi.order_id, oi.book_id FROM order_items oi LEFT JOIN orders o ON o.id = oi.order_id LEFT JOIN books b ON b.id = oi.book_id WHERE o.id IS NULL AND b.id IS NULL ORDER BY oi.id;',
      "SELECT oi.id, oi.order_id, oi.book_id FROM pragma_foreign_key_check('order_items') fk JOIN order_items oi ON oi.id = fk.rowid ORDER BY oi.id;",
    ],
  },
  {
    id: 'c5-december-active-customers',
    title: 'Active in December',
    prompt: `The shop is sending a thank-you note to every customer who was **active in December 2024**: they placed an order (any status) **or** wrote a review dated between 2024-12-01 and 2024-12-31, inclusive. Each customer gets **one** note.

Columns: customer \`id\`, \`first_name\`, \`last_name\`. Sort by last name, then first name. Use a set operator.`,
    dataset: 'bookstore',
    solution: `SELECT c.id, c.first_name, c.last_name
FROM customers c
JOIN orders o ON o.customer_id = c.id
WHERE o.order_date BETWEEN '2024-12-01' AND '2024-12-31'
UNION
SELECT c.id, c.first_name, c.last_name
FROM customers c
JOIN reviews r ON r.customer_id = c.id
WHERE r.created_at BETWEEN '2024-12-01' AND '2024-12-31'
ORDER BY last_name, first_name;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Build two lists of customers, one from December orders and one from December reviews, and combine them so nobody appears twice.',
      'Each half joins `customers` to its activity table (`orders` or `reviews`) and filters the dates. Put UNION (not UNION ALL) between them, and one ORDER BY at the end.',
      `SELECT c.id, c.first_name, c.last_name FROM customers c JOIN orders o ON o.customer_id = c.id
WHERE o.order_date BETWEEN '2024-12-01' AND '2024-12-31'
___
SELECT c.id, c.first_name, c.last_name FROM customers c JOIN reviews r ON r.customer_id = c.id
WHERE r.created_at BETWEEN ___ AND ___
ORDER BY last_name, first_name;`,
    ],
    explanation: `UNION removes duplicates both *between* the halves (Emma Garcia and Sara Kowalski both ordered and reviewed) and *within* them (Ravi Smith wrote two December reviews). UNION ALL would send some customers two or three notes.

Both halves return the same three columns in the same order, so their rows can be stacked. Sorting by \`last_name, first_name\` works because those names are unambiguous in the first SELECT. A bounded date range matters too: two reviews are dated January 2025, and \`created_at >= '2024-12-01'\` alone would include their authors.`,
    difficulty: 'medium',
    wrongAnswers: [
      "SELECT c.id, c.first_name, c.last_name FROM customers c JOIN orders o ON o.customer_id = c.id WHERE o.order_date BETWEEN '2024-12-01' AND '2024-12-31' UNION ALL SELECT c.id, c.first_name, c.last_name FROM customers c JOIN reviews r ON r.customer_id = c.id WHERE r.created_at BETWEEN '2024-12-01' AND '2024-12-31' ORDER BY last_name, first_name;",
      "SELECT c.id, c.first_name, c.last_name FROM customers c JOIN orders o ON o.customer_id = c.id WHERE o.order_date BETWEEN '2024-12-01' AND '2024-12-31' INTERSECT SELECT c.id, c.first_name, c.last_name FROM customers c JOIN reviews r ON r.customer_id = c.id WHERE r.created_at BETWEEN '2024-12-01' AND '2024-12-31' ORDER BY last_name, first_name;",
      "SELECT c.id, c.first_name, c.last_name FROM customers c JOIN orders o ON o.customer_id = c.id WHERE o.order_date >= '2024-12-01' UNION SELECT c.id, c.first_name, c.last_name FROM customers c JOIN reviews r ON r.customer_id = c.id WHERE r.created_at >= '2024-12-01' ORDER BY last_name, first_name;",
      "SELECT DISTINCT c.id, c.first_name, c.last_name FROM customers c JOIN orders o ON o.customer_id = c.id WHERE o.order_date BETWEEN '2024-12-01' AND '2024-12-31' ORDER BY last_name, first_name;",
    ],
  },
  {
    id: 'c5-ordered-not-reviewed',
    title: 'Bought but never reviewed',
    prompt: `The marketing team wants to ask buyers for reviews. Find the books that have been **ordered at least once** but have **no reviews at all**. Return each book's \`id\` and \`title\`, sorted by title. Use a set operator.`,
    dataset: 'bookstore',
    solution: `SELECT b.id, b.title
FROM books b
JOIN order_items oi ON oi.book_id = b.id
EXCEPT
SELECT b.id, b.title
FROM books b
JOIN reviews r ON r.book_id = b.id
ORDER BY title;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Build two lists of (id, title): books that appear on an order line, and books that have a review. You want the first list minus the second.',
      'Join `books` to `order_items` in the first SELECT and to `reviews` in the second, and put EXCEPT between them.',
      `SELECT b.id, b.title FROM books b JOIN order_items oi ON oi.book_id = b.id
EXCEPT
SELECT b.id, b.title FROM books b JOIN ___ r ON r.book_id = b.id
ORDER BY title;`,
    ],
    explanation: `EXCEPT keeps rows of the first query that don't appear in the second, and removes duplicates. That's handy here, because a book ordered many times appears many times in the first SELECT.

Order matters: \`reviews EXCEPT order_items\` would ask for reviewed books that were never ordered (there are none). Both halves must return the same columns, which is why each one joins \`books\` to get the title. An anti-join (\`LEFT JOIN reviews ... WHERE r.id IS NULL\`, plus DISTINCT) gives the same answer.`,
    difficulty: 'medium',
    wrongAnswers: [
      'SELECT b.id, b.title FROM books b JOIN order_items oi ON oi.book_id = b.id INTERSECT SELECT b.id, b.title FROM books b JOIN reviews r ON r.book_id = b.id ORDER BY title;',
      'SELECT b.id, b.title FROM books b JOIN reviews r ON r.book_id = b.id EXCEPT SELECT b.id, b.title FROM books b JOIN order_items oi ON oi.book_id = b.id ORDER BY title;',
      'SELECT book_id FROM order_items EXCEPT SELECT book_id FROM reviews ORDER BY book_id;',
    ],
  },
  {
    id: 'c5-staff-directory-view',
    title: 'A staff directory without salaries',
    prompt: `Create a **view** named \`staff_directory\` that the whole company can use. It must have exactly these columns, in this order:

- \`name\` — the employee's name
- \`title\`
- \`department\`
- \`manager\` — the manager's name (\`NULL\` for the CEO)

One row per employee. Salaries and hire dates must not be visible through the view.`,
    dataset: 'bookstore',
    solution: `CREATE VIEW staff_directory AS
SELECT e.name, e.title, e.department, m.name AS manager
FROM employees e
LEFT JOIN employees m ON m.id = e.manager_id;`,
    check: {
      kind: 'state',
      probes: [
        { sql: "SELECT type FROM sqlite_schema WHERE name = 'staff_directory'", label: 'staff_directory exists and is a view (not a table)' },
        {
          sql: "SELECT name FROM pragma_table_info('staff_directory') ORDER BY cid",
          label: 'the view has exactly the columns name, title, department, manager',
        },
        { sql: 'SELECT * FROM staff_directory ORDER BY name', label: 'one row per employee, including the CEO with a NULL manager' },
      ],
    },
    hints: [
      'A view is just `CREATE VIEW name AS` followed by a SELECT. The SELECT here is a self-join.',
      'Join `employees e` to `employees m` on `m.id = e.manager_id`. The CEO has no manager, so the join must keep her. Alias the manager\'s name as `manager`.',
      `CREATE VIEW staff_directory AS
SELECT e.name, e.title, e.department, m.name AS ___
FROM employees e
___ JOIN employees m ON m.id = e.manager_id;`,
    ],
    explanation: `The view exposes four columns and nothing else, so anyone querying \`staff_directory\` can't see salaries. In a server database you'd grant access to the view and not to the \`employees\` table.

The LEFT JOIN matters: an inner join would drop Helena Cruz, and a directory without the CEO is a bug someone will notice. \`CREATE TABLE staff_directory AS SELECT ...\` would copy the rows once instead, and the copy would go stale the next time someone is hired.`,
    difficulty: 'medium',
    wrongAnswers: [
      'CREATE VIEW staff_directory AS SELECT e.name, e.title, e.department, m.name AS manager FROM employees e JOIN employees m ON m.id = e.manager_id;',
      'CREATE VIEW staff_directory AS SELECT e.name, e.title, e.department, e.salary, m.name AS manager FROM employees e LEFT JOIN employees m ON m.id = e.manager_id;',
      'CREATE TABLE staff_directory AS SELECT e.name, e.title, e.department, m.name AS manager FROM employees e LEFT JOIN employees m ON m.id = e.manager_id;',
    ],
  },
  {
    id: 'c5-catalogue-view-publisher',
    title: 'Add the publisher to the catalogue',
    prompt: `A view named \`catalogue\` already exists, with columns \`title\`, \`author\`, \`price\`. Reports depend on its name, so keep it, but change it to have these columns, in this order:

- \`title\`
- \`author\` — the author's name
- \`publisher\` — the publisher's name (\`NULL\` for self-published books)
- \`price\`

All 60 books must still appear.`,
    dataset: 'bookstore',
    setup: `CREATE VIEW catalogue AS
SELECT b.title, a.name AS author, b.price
FROM books b
JOIN authors a ON a.id = b.author_id;`,
    solution: `DROP VIEW catalogue;
CREATE VIEW catalogue AS
SELECT b.title, a.name AS author, p.name AS publisher, b.price
FROM books b
JOIN authors a         ON a.id = b.author_id
LEFT JOIN publishers p ON p.id = b.publisher_id;`,
    check: {
      kind: 'state',
      probes: [
        { sql: "SELECT type FROM sqlite_schema WHERE name = 'catalogue'", label: 'catalogue is still a view' },
        { sql: "SELECT name FROM pragma_table_info('catalogue') ORDER BY cid", label: 'catalogue has the columns title, author, publisher, price' },
        { sql: 'SELECT * FROM catalogue ORDER BY title', label: 'all 60 books appear, self-published ones with a NULL publisher' },
      ],
    },
    hints: [
      'SQLite can\'t alter a view in place. Remove the old one, then create the new version under the same name.',
      'Two statements: `DROP VIEW catalogue;` then `CREATE VIEW catalogue AS ...`. Self-published books have a NULL `publisher_id`, so think about which join keeps them.',
      `DROP VIEW catalogue;
CREATE VIEW catalogue AS
SELECT b.title, a.name AS author, p.name AS publisher, b.price
FROM books b
JOIN authors a ON a.id = b.author_id
___ JOIN publishers p ON p.id = b.publisher_id;`,
    ],
    explanation: `Running only \`CREATE VIEW catalogue ...\` fails with *view catalogue already exists*, and SQLite has no \`CREATE OR REPLACE VIEW\`, so DROP + CREATE is the way to change a view. \`DROP VIEW IF EXISTS\` makes the script safe to run twice.

The publisher join must be a LEFT JOIN: three books have no publisher, and an inner join would quietly remove them from every report built on the view. The author join can stay INNER because \`author_id\` is NOT NULL and always matches.`,
    difficulty: 'medium',
    wrongAnswers: [
      'DROP VIEW catalogue; CREATE VIEW catalogue AS SELECT b.title, a.name AS author, p.name AS publisher, b.price FROM books b JOIN authors a ON a.id = b.author_id JOIN publishers p ON p.id = b.publisher_id;',
      'CREATE VIEW catalogue AS SELECT b.title, a.name AS author, p.name AS publisher, b.price FROM books b JOIN authors a ON a.id = b.author_id LEFT JOIN publishers p ON p.id = b.publisher_id;',
      'DROP VIEW catalogue; CREATE VIEW catalogue AS SELECT b.title, a.name AS author, b.price, p.name AS publisher FROM books b JOIN authors a ON a.id = b.author_id LEFT JOIN publishers p ON p.id = b.publisher_id;',
    ],
  },
];
