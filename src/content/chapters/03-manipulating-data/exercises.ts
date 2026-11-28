import type { Exercise } from '../../types';

export const exercises: Exercise[] = [
  {
    id: 'c3-new-publishers',
    title: 'Sign two publishers',
    prompt: `The store has signed two new publishers. Add both to \`publishers\` **in one INSERT statement**, in this order, and let SQLite assign the ids:

| name | country | founded_year |
|---|---|---|
| Tidewater Books | Ireland | *unknown* |
| Copperline Editions | Canada | 2008 |

An unknown founding year must be stored as a real \`NULL\`.`,
    dataset: 'bookstore',
    solution: `INSERT INTO publishers (name, country, founded_year) VALUES
  ('Tidewater Books', 'Ireland', NULL),
  ('Copperline Editions', 'Canada', 2008);`,
    check: {
      kind: 'state',
      probes: [{ sql: 'SELECT * FROM publishers ORDER BY id', label: 'publishers 9 and 10 are the two new publishers, with NULL for the unknown year' }],
    },
    hints: [
      'One INSERT can add several rows: put each row in its own parentheses and separate them with commas.',
      'List the three columns you are filling after the table name, then write `VALUES (...), (...)`. Unknown means `NULL` without quotes.',
      "INSERT INTO publishers (name, country, founded_year) VALUES\n  ('Tidewater Books', 'Ireland', ___),\n  ('___', 'Canada', 2008);",
    ],
    explanation:
      "Because you left `id` out of the column list, SQLite generated 9 and 10 — one more than the largest existing id each time. Writing `'NULL'` in quotes would have stored the text \"NULL\", which a later `WHERE founded_year IS NULL` would not find. Without the column list, the statement would fail with *table publishers has 4 columns but 3 values were supplied*.",
    difficulty: 'easy',
    wrongAnswers: [
      "INSERT INTO publishers (name, country, founded_year) VALUES ('Tidewater Books', 'Ireland', 'NULL'), ('Copperline Editions', 'Canada', 2008);",
      "INSERT INTO publishers (name, country, founded_year) VALUES ('Copperline Editions', 'Canada', 2008), ('Tidewater Books', 'Ireland', NULL);",
      "INSERT INTO publishers VALUES ('Tidewater Books', 'Ireland', NULL), ('Copperline Editions', 'Canada', 2008);",
      "INSERT INTO publishers (id, name, country, founded_year) VALUES (8, 'Tidewater Books', 'Ireland', NULL), (9, 'Copperline Editions', 'Canada', 2008);",
    ],
  },
  {
    id: 'c3-cart-upsert',
    title: 'Add to cart',
    prompt: `A shopping cart is stored in \`cart_items(book_id PRIMARY KEY, quantity)\`. It currently holds book 7 (quantity 1) and book 38 (quantity 2).

The customer now clicks "Add to cart" for **1 copy of book 38** and **3 copies of book 47**. Write **one INSERT statement** that adds both: a book that is already in the cart must have its quantity **increased** by the amount added; a new book is inserted normally.

Expected cart afterwards: book 7 → 1, book 38 → 3, book 47 → 3.`,
    dataset: 'bookstore',
    setup: `CREATE TABLE cart_items (
  book_id  INTEGER PRIMARY KEY REFERENCES books(id),
  quantity INTEGER NOT NULL CHECK (quantity > 0)
);
INSERT INTO cart_items (book_id, quantity) VALUES (7, 1), (38, 2);`,
    solution: `INSERT INTO cart_items (book_id, quantity) VALUES (38, 1), (47, 3)
ON CONFLICT (book_id) DO UPDATE SET quantity = quantity + excluded.quantity;`,
    check: {
      kind: 'state',
      probes: [{ sql: 'SELECT book_id, quantity FROM cart_items ORDER BY book_id', label: 'cart holds book 7 x1, book 38 x3, book 47 x3' }],
    },
    hints: [
      'This is an upsert: insert, but on a duplicate key update the existing row instead.',
      'Add `ON CONFLICT (book_id) DO UPDATE SET ...` after the VALUES list. Inside it, `excluded.quantity` is the quantity you tried to insert.',
      'INSERT INTO cart_items (book_id, quantity) VALUES (38, 1), (47, 3)\nON CONFLICT (book_id) DO UPDATE SET quantity = ___ + excluded.___;',
    ],
    explanation:
      '`quantity` on its own refers to the value already in the cart (2), and `excluded.quantity` to the value from the attempted insert (1), so book 38 ends up with 3. `INSERT OR REPLACE` would have deleted the old row and stored 1; `INSERT OR IGNORE` would have left it at 2; `SET quantity = excluded.quantity` overwrites instead of adding. A plain INSERT fails with *UNIQUE constraint failed: cart_items.book_id*.',
    difficulty: 'medium',
    wrongAnswers: [
      'INSERT OR REPLACE INTO cart_items (book_id, quantity) VALUES (38, 1), (47, 3);',
      'INSERT OR IGNORE INTO cart_items (book_id, quantity) VALUES (38, 1), (47, 3);',
      'INSERT INTO cart_items (book_id, quantity) VALUES (38, 1), (47, 3) ON CONFLICT (book_id) DO UPDATE SET quantity = excluded.quantity;',
      'INSERT INTO cart_items (book_id, quantity) VALUES (38, 1), (47, 3);',
    ],
  },
  {
    id: 'c3-update-contact',
    title: 'A customer moved',
    prompt: `The customer whose email is \`kai.okafor@example.com\` called: he now lives in **Mumbai** and his new phone number is **+91-22-5550-1234**.

Update his \`city\` and \`phone\` — and nothing else, for nobody else.`,
    dataset: 'bookstore',
    solution: `UPDATE customers
SET city = 'Mumbai',
    phone = '+91-22-5550-1234'
WHERE email = 'kai.okafor@example.com';`,
    check: {
      kind: 'state',
      probes: [{ sql: 'SELECT * FROM customers ORDER BY id', label: 'only Kai Okafor (id 8) has a new city and phone' }],
    },
    hints: [
      'You are changing existing values, so this is an UPDATE. The email identifies exactly one customer.',
      'Set two columns in one SET clause, separated by a comma, and filter with `WHERE email = ...`.',
      "UPDATE customers\nSET city = '___', phone = '___'\nWHERE email = '___';",
    ],
    explanation:
      "The email is unique, so the WHERE clause matches exactly one row. Filtering by `first_name = 'Kai'` would also rewrite Kai Brown and Kai Kowalski, and a missing WHERE would move all 50 customers to Mumbai. Text comparison with `=` is case-sensitive, so `'Kai.Okafor@example.com'` matches nobody — the UPDATE \"succeeds\" with 0 rows affected.",
    difficulty: 'easy',
    wrongAnswers: [
      "UPDATE customers SET city = 'Mumbai', phone = '+91-22-5550-1234' WHERE first_name = 'Kai';",
      "UPDATE customers SET city = 'Mumbai' WHERE email = 'kai.okafor@example.com';",
      "UPDATE customers SET city = 'Mumbai', phone = '+91-22-5550-1234';",
      "UPDATE customers SET city = 'Mumbai', phone = '+91-22-5550-1234' WHERE email = 'Kai.Okafor@example.com';",
    ],
  },
  {
    id: 'c3-price-tiers',
    title: 'New price tiers',
    prompt: `Marketing is moving books up one price tier:

- books that currently cost **9.99** should cost **12.99**, and
- books that currently cost **12.99** should cost **14.99**.

Every other book keeps its price. "Currently" means the price *before* your change — no book should move up two tiers.`,
    dataset: 'bookstore',
    solution: `UPDATE books SET price = 14.99 WHERE price = 12.99;
UPDATE books SET price = 12.99 WHERE price = 9.99;`,
    check: {
      kind: 'state',
      probes: [{ sql: 'SELECT id, price FROM books ORDER BY id', label: 'each 9.99 book now costs 12.99, and each original 12.99 book costs 14.99' }],
    },
    hints: [
      'Two UPDATE statements run one after the other — the second one sees the result of the first.',
      'If you raise 9.99 to 12.99 first, those books now match `price = 12.99` too. Which update should run first?',
      'UPDATE books SET price = 14.99 WHERE price = ___;\nUPDATE books SET price = ___ WHERE price = 9.99;',
    ],
    explanation:
      'Statements run in order, and each one sees the data left by the previous one. Raising 9.99 → 12.99 first would make those books match the next `WHERE price = 12.99`, pushing them all the way to 14.99. Doing the higher tier first avoids the collision. (A `CASE` expression, covered in Chapter 7 (Scalar Functions), can also do it in a single UPDATE, because every `SET` expression reads the old values.)',
    difficulty: 'medium',
    wrongAnswers: [
      'UPDATE books SET price = 12.99 WHERE price = 9.99;\nUPDATE books SET price = 14.99 WHERE price = 12.99;',
      'UPDATE books SET price = price + 3 WHERE price IN (9.99, 12.99);',
      'UPDATE books SET price = 12.99 WHERE price = 9.99;',
    ],
  },
  {
    id: 'c3-moderate-reviews',
    title: 'Moderate the reviews',
    prompt: 'The moderation policy says a **2-star review with no comment** (its `comment` is NULL) adds nothing for other shoppers. Delete every such review, and no others.',
    dataset: 'bookstore',
    solution: 'DELETE FROM reviews\nWHERE rating = 2 AND comment IS NULL;',
    check: {
      kind: 'state',
      probes: [{ sql: 'SELECT id FROM reviews ORDER BY id', label: 'exactly the 2-star reviews without a comment are gone' }],
    },
    hints: [
      'DELETE needs a WHERE clause with two conditions that must both be true.',
      'A missing comment is NULL — and NULL is tested with `IS NULL`, never `= NULL`.',
      'DELETE FROM reviews\nWHERE rating = ___ AND comment ___;',
    ],
    explanation:
      '`comment = NULL` is never true (comparing with NULL gives NULL), so that version deletes nothing and reports 0 rows affected — a silent failure. Using OR instead of AND, or dropping the comment condition, deletes reviews that have useful text. Preview with `SELECT * FROM reviews WHERE rating = 2 AND comment IS NULL;` first: three rows.',
    difficulty: 'easy',
    wrongAnswers: [
      'DELETE FROM reviews WHERE rating = 2 AND comment = NULL;',
      'DELETE FROM reviews WHERE rating = 2;',
      'DELETE FROM reviews WHERE rating = 2 OR comment IS NULL;',
    ],
  },
  {
    id: 'c3-purge-cancelled',
    title: 'Purge cancelled 2023 orders',
    prompt: `Cancelled orders from **2023** are cluttering the reports. Remove every order with status \`'cancelled'\` and an \`order_date\` in 2023, **together with all of their order items** (rows in \`order_items\` pointing at those orders).

Cancelled orders from 2024, and all other orders, must stay.`,
    dataset: 'bookstore',
    solution: `DELETE FROM order_items
WHERE order_id IN (
  SELECT id FROM orders
  WHERE status = 'cancelled' AND order_date BETWEEN '2023-01-01' AND '2023-12-31'
);
DELETE FROM orders
WHERE status = 'cancelled' AND order_date BETWEEN '2023-01-01' AND '2023-12-31';`,
    check: {
      kind: 'state',
      probes: [
        { sql: 'SELECT id FROM orders ORDER BY id', label: "only the 14 cancelled orders from 2023 are removed from orders" },
        { sql: 'SELECT id FROM order_items ORDER BY id', label: 'the line items of those orders are removed, and no others' },
      ],
    },
    hints: [
      '`order_items.order_id` points at `orders.id`, so the items (children) must be deleted before the orders (parent).',
      'Delete the items with `WHERE order_id IN (SELECT id FROM orders WHERE ...)`, then delete the orders with the same conditions.',
      "DELETE FROM order_items WHERE order_id IN (SELECT id FROM orders WHERE status = 'cancelled' AND order_date ___);\nDELETE FROM orders WHERE ___;",
    ],
    explanation:
      "Deleting the orders first fails with *FOREIGN KEY constraint failed*, because their items still point at them. The subquery produces the list of order ids to clean up; reusing exactly the same conditions in both statements guarantees the two deletes cover the same orders. On a real system you would wrap both in `BEGIN` … `COMMIT`. `order_date LIKE '2023%'` would work as well, since dates are stored as 'YYYY-MM-DD' text.",
    difficulty: 'medium',
    wrongAnswers: [
      "DELETE FROM orders WHERE status = 'cancelled' AND order_date BETWEEN '2023-01-01' AND '2023-12-31';\nDELETE FROM order_items WHERE order_id NOT IN (SELECT id FROM orders);",
      "DELETE FROM order_items WHERE order_id IN (SELECT id FROM orders WHERE status = 'cancelled');\nDELETE FROM orders WHERE status = 'cancelled';",
      "DELETE FROM order_items WHERE order_id IN (SELECT id FROM orders WHERE status = 'cancelled' AND order_date BETWEEN '2023-01-01' AND '2023-12-31');",
    ],
  },
];
