import type { Exercise } from '../../types';

export const challenges: Exercise[] = [
  {
    id: 'c3-inserting-customers',
    title: 'Inserting Customers',
    prompt: `Four people filled in the sign-up form today. Add them to \`customers\` **in the order listed**, letting the database assign the ids:

| first_name | last_name | email | phone | city | country | joined_at | referred by |
|---|---|---|---|---|---|---|---|
| Priya | Shah | priya.shah@example.com | *none* | Leeds | UK | 2025-01-06 | the existing customer whose email is \`liam.tanaka@example.com\` |
| Mateo | Bianchi | mateo.bianchi@example.com | +39-02-555-0142 | Milan | Italy | 2025-01-06 | — |
| Zoe | Jensen | zoe.jensen@example.com | +44-161-555-0199 | Manchester | UK | 2025-01-07 | — |
| Grace | Kim | *none* | +1-555-0199 | *none* | USA | 2025-01-07 | — |

Rules:

- Missing values (*none*, —) are stored as \`NULL\`.
- \`referred_by\` holds the **id** of the referring customer.
- Zoe Jensen is **already a customer** (same email). Her existing row must stay exactly as it is — no second row for her, no changes to hers — and her duplicate must not stop the other sign-ups from being saved.`,
    dataset: 'bookstore',
    solution: `INSERT INTO customers (first_name, last_name, email, phone, city, country, joined_at, referred_by) VALUES
  ('Priya', 'Shah',   'priya.shah@example.com',  NULL,              'Leeds',      'UK',    '2025-01-06',
     (SELECT id FROM customers WHERE email = 'liam.tanaka@example.com')),
  ('Mateo', 'Bianchi', 'mateo.bianchi@example.com', '+39-02-555-0142', 'Milan',      'Italy', '2025-01-06', NULL),
  ('Zoe',   'Jensen', 'zoe.jensen@example.com',  '+44-161-555-0199', 'Manchester', 'UK',   '2025-01-07', NULL),
  ('Grace', 'Kim',    NULL,                      '+1-555-0199',     NULL,         'USA',   '2025-01-07', NULL)
ON CONFLICT (email) DO NOTHING;`,
    check: {
      kind: 'state',
      probes: [
        {
          sql: 'SELECT * FROM customers ORDER BY id',
          label: 'Priya, Mateo and Grace are customers 51–53 with the right details; Zoe Jensen (47) is unchanged',
        },
      ],
    },
    hints: [
      'First find the id of the referring customer with a SELECT on `customers`. Then think about what should happen to the row whose email already exists.',
      'A multi-row INSERT with the full column list does the job. To skip a row whose unique `email` already exists, add `ON CONFLICT (email) DO NOTHING` (or leave Zoe out). Remember that NULL is written without quotes.',
      "INSERT INTO customers (first_name, last_name, email, phone, city, country, joined_at, referred_by) VALUES\n  ('Priya', 'Shah', 'priya.shah@example.com', NULL, 'Leeds', 'UK', '2025-01-06', ___),\n  ...\nON CONFLICT (email) DO ___;",
    ],
    explanation: `Liam Tanaka is customer 3, so Priya's \`referred_by\` is 3 — the solution looks it up with a small subquery instead of hard-coding it, but typing 3 after checking with a SELECT is just as correct. \`ON CONFLICT (email) DO NOTHING\` skips Zoe's row and keeps the rest of the statement going; Grace's NULL email does not conflict with anyone, because UNIQUE allows any number of NULLs.

Why not the other options? A plain INSERT stops with *UNIQUE constraint failed: customers.email* and saves nobody. \`INSERT OR REPLACE\` deletes Zoe's row (id 47) and re-creates her as a new customer with a new id — if she had orders, it would fail on the foreign key instead. An upsert with \`DO UPDATE\` would overwrite her phone and city, which you were told not to change. \`INSERT OR IGNORE\` would also work here, but it silently skips rows that break *any* constraint (a missing last name, say), whereas \`ON CONFLICT (email)\` only forgives the case you expected.`,
    difficulty: 'medium',
    wrongAnswers: [
      `INSERT INTO customers (first_name, last_name, email, phone, city, country, joined_at, referred_by) VALUES
  ('Priya', 'Shah', 'priya.shah@example.com', NULL, 'Leeds', 'UK', '2025-01-06', 3),
  ('Mateo', 'Bianchi', 'mateo.bianchi@example.com', '+39-02-555-0142', 'Milan', 'Italy', '2025-01-06', NULL),
  ('Zoe', 'Jensen', 'zoe.jensen@example.com', '+44-161-555-0199', 'Manchester', 'UK', '2025-01-07', NULL),
  ('Grace', 'Kim', NULL, '+1-555-0199', NULL, 'USA', '2025-01-07', NULL);`,
      `INSERT OR REPLACE INTO customers (first_name, last_name, email, phone, city, country, joined_at, referred_by) VALUES
  ('Priya', 'Shah', 'priya.shah@example.com', NULL, 'Leeds', 'UK', '2025-01-06', 3),
  ('Mateo', 'Bianchi', 'mateo.bianchi@example.com', '+39-02-555-0142', 'Milan', 'Italy', '2025-01-06', NULL),
  ('Zoe', 'Jensen', 'zoe.jensen@example.com', '+44-161-555-0199', 'Manchester', 'UK', '2025-01-07', NULL),
  ('Grace', 'Kim', NULL, '+1-555-0199', NULL, 'USA', '2025-01-07', NULL);`,
      `INSERT INTO customers (first_name, last_name, email, phone, city, country, joined_at, referred_by) VALUES
  ('Priya', 'Shah', 'priya.shah@example.com', NULL, 'Leeds', 'UK', '2025-01-06', NULL),
  ('Mateo', 'Bianchi', 'mateo.bianchi@example.com', '+39-02-555-0142', 'Milan', 'Italy', '2025-01-06', NULL),
  ('Zoe', 'Jensen', 'zoe.jensen@example.com', '+44-161-555-0199', 'Manchester', 'UK', '2025-01-07', NULL),
  ('Grace', 'Kim', NULL, '+1-555-0199', NULL, 'USA', '2025-01-07', NULL)
ON CONFLICT (email) DO NOTHING;`,
      `INSERT INTO customers (first_name, last_name, email, phone, city, country, joined_at, referred_by) VALUES
  ('Priya', 'Shah', 'priya.shah@example.com', '', 'Leeds', 'UK', '2025-01-06', 3),
  ('Mateo', 'Bianchi', 'mateo.bianchi@example.com', '+39-02-555-0142', 'Milan', 'Italy', '2025-01-06', NULL),
  ('Grace', 'Kim', '', '+1-555-0199', '', 'USA', '2025-01-07', NULL);`,
      `INSERT INTO customers (first_name, last_name, email, phone, city, country, joined_at, referred_by) VALUES
  ('Priya', 'Shah', 'priya.shah@example.com', NULL, 'Leeds', 'UK', '2025-01-06', 3),
  ('Mateo', 'Bianchi', 'mateo.bianchi@example.com', '+39-02-555-0142', 'Milan', 'Italy', '2025-01-06', NULL),
  ('Zoe', 'Jensen', 'zoe.jensen@example.com', '+44-161-555-0199', 'Manchester', 'UK', '2025-01-07', NULL),
  ('Grace', 'Kim', NULL, '+1-555-0199', NULL, 'USA', '2025-01-07', NULL)
ON CONFLICT (email) DO UPDATE SET phone = excluded.phone, city = excluded.city;`,
    ],
  },
  {
    id: 'c3-updating-bookstore',
    title: 'Updating Bookstore',
    prompt: `Two changes arrived from the purchasing team:

1. **Restock.** Every book with **fewer than 5** copies in stock receives a delivery of **20 copies** — add 20 to its current stock.
2. **Price rise.** Every book in the **Databases** category becomes **10% more expensive**, rounded to 2 decimal places with \`ROUND(..., 2)\`. Find the category by its name in \`categories\`.

Apply both changes. Every other book, and every other column, stays as it is.`,
    dataset: 'bookstore',
    solution: `UPDATE books
SET stock = stock + 20
WHERE stock < 5;

UPDATE books
SET price = ROUND(price * 1.1, 2)
WHERE category_id IN (SELECT id FROM categories WHERE name = 'Databases');`,
    check: {
      kind: 'state',
      probes: [
        {
          sql: 'SELECT id, price, stock FROM books ORDER BY id',
          label: 'low-stock books gained 20 copies and Databases books cost 10% more (rounded to cents); nothing else changed',
        },
      ],
    },
    hints: [
      'Two separate UPDATE statements, each with its own WHERE. Both changes are relative to the current value.',
      'Use `stock = stock + 20` and `price = ROUND(price * 1.1, 2)`. For the category, either look up its id first or use `category_id IN (SELECT id FROM categories WHERE name = ...)`.',
      "UPDATE books SET stock = ___ WHERE stock < 5;\nUPDATE books SET price = ROUND(___, 2) WHERE category_id IN (SELECT id FROM categories WHERE name = '___');",
    ],
    explanation: `Each UPDATE reads the current value of the column and writes a new one, so 3 copies become 23 and 0 become 20 — \`SET stock = 20\` would have *lost* the copies already on the shelf. "Fewer than 5" is \`< 5\`; \`<= 5\` would also restock the two books that have exactly 5.

\`ROUND(price * 1.1, 2)\` matters: \`39.99 * 1.1\` is \`43.989000000000004\` in floating point, which is not a price anyone can pay. Looking the category up by name (it is id 13) keeps the statement correct even if ids differ between environments — a habit that pays off when the same script runs on a test and a production database.`,
    difficulty: 'medium',
    wrongAnswers: [
      "UPDATE books SET stock = 20 WHERE stock < 5;\nUPDATE books SET price = ROUND(price * 1.1, 2) WHERE category_id IN (SELECT id FROM categories WHERE name = 'Databases');",
      "UPDATE books SET stock = stock + 20 WHERE stock <= 5;\nUPDATE books SET price = ROUND(price * 1.1, 2) WHERE category_id IN (SELECT id FROM categories WHERE name = 'Databases');",
      "UPDATE books SET stock = stock + 20 WHERE stock < 5;\nUPDATE books SET price = price * 1.1 WHERE category_id IN (SELECT id FROM categories WHERE name = 'Databases');",
      "UPDATE books SET stock = stock + 20 WHERE stock < 5;\nUPDATE books SET price = ROUND(price * 0.1, 2) WHERE category_id IN (SELECT id FROM categories WHERE name = 'Databases');",
      'UPDATE books SET stock = stock + 20 WHERE stock < 5;\nUPDATE books SET price = ROUND(price * 1.1, 2) WHERE category_id = 3;',
    ],
  },
  {
    id: 'c3-deleting-books',
    title: 'Deleting Books',
    prompt: `The catalogue team wants to clear out dead entries: books that have **never been ordered** (no row in \`order_items\` refers to them) **and** have **fewer than 5 copies** in stock.

Delete those books, together with any **reviews** that point at them. Books that have ever been ordered must not be deleted — their order history has to stay intact — and reviews of books you keep must stay too.`,
    dataset: 'bookstore',
    setup: `INSERT INTO reviews (book_id, customer_id, rating, comment, created_at) VALUES
  (31, 12, 4, 'Found a copy at the library. Lovely book.', '2024-11-02'),
  (46, 20, 5, 'Every web developer should read this.', '2024-12-01');`,
    solution: `DELETE FROM reviews
WHERE book_id IN (
  SELECT id FROM books
  WHERE stock < 5
    AND id NOT IN (SELECT book_id FROM order_items)
);

DELETE FROM books
WHERE stock < 5
  AND id NOT IN (SELECT book_id FROM order_items);`,
    check: {
      kind: 'state',
      probes: [
        { sql: 'SELECT id FROM books ORDER BY id', label: 'only never-ordered books with fewer than 5 copies are deleted' },
        { sql: 'SELECT id, book_id FROM reviews ORDER BY id', label: 'reviews of the deleted books are gone; all other reviews remain' },
      ],
    },
    hints: [
      'First preview the books that match both conditions. "Never ordered" means the book id does not appear in `order_items.book_id`. Then think about which rows point at those books.',
      'Use `id NOT IN (SELECT book_id FROM order_items)` for "never ordered". Reviews reference books, so delete the reviews first, then the books.',
      'DELETE FROM reviews WHERE book_id IN (SELECT id FROM books WHERE stock < 5 AND id NOT IN (SELECT ___ FROM ___));\nDELETE FROM books WHERE ___;',
    ],
    explanation: `Two books qualify: *Second Spring* (id 22, out of stock) and *Voice of the Valley* (id 31, 1 copy). Book 31 has a review, so deleting the book first fails with *FOREIGN KEY constraint failed* — the review must go first. Book 46 also has a review and was never ordered, but it has 19 copies, so both it and its review stay.

The foreign keys are your safety net here: a careless \`DELETE FROM books WHERE stock < 5\` is *rejected* because most of those books have order lines pointing at them. Without the foreign keys it would have silently destroyed order history. A good routine for any multi-table delete: preview with SELECT, delete children before parents, and wrap the statements in \`BEGIN\` … \`COMMIT\`.

> \`NOT IN (SELECT ...)\` is safe here because \`order_items.book_id\` can never be NULL. Chapter 8 explains why a NULL in that list would make \`NOT IN\` match nothing.`,
    difficulty: 'medium',
    wrongAnswers: [
      'DELETE FROM books WHERE stock < 5 AND id NOT IN (SELECT book_id FROM order_items);',
      'DELETE FROM reviews WHERE book_id IN (SELECT id FROM books WHERE id NOT IN (SELECT book_id FROM order_items));\nDELETE FROM books WHERE id NOT IN (SELECT book_id FROM order_items);',
      'DELETE FROM reviews WHERE book_id IN (SELECT id FROM books WHERE stock < 5);\nDELETE FROM books WHERE stock < 5;',
      'DELETE FROM reviews WHERE book_id = 31;\nDELETE FROM books WHERE id = 31;',
      'DELETE FROM books WHERE stock < 5 AND id NOT IN (SELECT book_id FROM order_items);\nDELETE FROM reviews WHERE book_id NOT IN (SELECT id FROM books);',
    ],
  },
];
