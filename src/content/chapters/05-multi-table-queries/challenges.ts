import type { Exercise } from '../../types';

export const challenges: Exercise[] = [
  {
    id: 'c5-inactive-customers',
    title: 'Inactive Customers',
    prompt: `Marketing wants to win back people who signed up but never bought anything. List every customer who has **never placed an order** of any status (a cancelled order still counts as an order).

Columns: \`id\`, \`first_name\`, \`last_name\`, \`email\`. Customers without an email address must still be listed (their email shows as \`NULL\`). Sort by \`id\`.`,
    dataset: 'bookstore',
    solution: `SELECT c.id, c.first_name, c.last_name, c.email
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id
WHERE o.id IS NULL
ORDER BY c.id;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'You are looking for customers with **no** matching row in `orders`: an anti-join.',
      'LEFT JOIN `orders` to `customers`, then keep the rows where the order side came back empty. Test the order\'s primary key with IS NULL.',
      `SELECT c.id, c.first_name, c.last_name, c.email
FROM customers c
LEFT JOIN orders o ON o.customer_id = ___
WHERE ___ IS NULL
ORDER BY c.id;`,
    ],
    explanation: `The LEFT JOIN keeps every customer; for those with no orders, all \`orders\` columns are NULL, so \`o.id IS NULL\` picks out exactly the customers who never ordered. Nine customers qualify.

Two traps: an INNER JOIN throws the unmatched customers away before WHERE runs, so the result is empty; and adding \`AND o.status <> 'cancelled'\` to the ON clause changes the question to "never placed a *successful* order", which adds customer 19, whose only orders were all cancelled. Read the business rule carefully before deciding where a condition goes.`,
    difficulty: 'easy',
    wrongAnswers: [
      'SELECT c.id, c.first_name, c.last_name, c.email FROM customers c JOIN orders o ON o.customer_id = c.id WHERE o.id IS NULL ORDER BY c.id;',
      'SELECT c.id, c.first_name, c.last_name, c.email FROM customers c LEFT JOIN orders o ON o.customer_id = c.id WHERE o.customer_id = NULL ORDER BY c.id;',
      "SELECT c.id, c.first_name, c.last_name, c.email FROM customers c LEFT JOIN orders o ON o.customer_id = c.id AND o.status <> 'cancelled' WHERE o.id IS NULL ORDER BY c.id;",
    ],
  },
  {
    id: 'c5-recent-3-orders',
    title: 'Recent 3 Orders',
    prompt: `Customer service reviews the latest cancellations every Monday. Show the **3 most recent cancelled orders** with the name of the customer who placed each one.

Columns: order \`id\`, \`order_date\`, the customer's \`first_name\`, \`last_name\`.

Newest first. When two orders share the same date, the one with the **higher order id** was placed later and comes first.`,
    dataset: 'bookstore',
    solution: `SELECT o.id, o.order_date, c.first_name, c.last_name
FROM orders o
JOIN customers c ON c.id = o.customer_id
WHERE o.status = 'cancelled'
ORDER BY o.order_date DESC, o.id DESC
LIMIT 3;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Join `orders` to `customers` for the names, keep only cancelled orders, then sort newest first and keep three rows.',
      'Sort by `order_date DESC` and break ties with `id DESC`. LIMIT applies after the sort.',
      `SELECT o.id, o.order_date, c.first_name, c.last_name
FROM orders o
JOIN customers c ON c.id = o.customer_id
WHERE o.status = '___'
ORDER BY o.order_date ___, o.id ___
LIMIT 3;`,
    ],
    explanation: `The third and fourth most recent cancellations (orders 198 and 199) were both placed on 2024-10-25. Without a tie-breaker, which one makes the top 3 is up to the database, and it can change between runs or versions. \`o.id DESC\` settles it: 199 is newer.

Any "top N" query needs a sort order that is **total**: no two rows may be tied on every sort column, or the cut-off is arbitrary. Adding the primary key as the last sort column is the standard fix.`,
    difficulty: 'easy',
    wrongAnswers: [
      'SELECT o.id, o.order_date, c.first_name, c.last_name FROM orders o JOIN customers c ON c.id = o.customer_id ORDER BY o.order_date DESC, o.id DESC LIMIT 3;',
      "SELECT o.id, o.order_date, c.first_name, c.last_name FROM orders o JOIN customers c ON c.id = o.customer_id WHERE o.status = 'cancelled' ORDER BY o.order_date DESC, o.id LIMIT 3;",
      "SELECT o.id, o.order_date, c.first_name, c.last_name FROM orders o JOIN customers c ON c.id = o.customer_id WHERE o.status = 'cancelled' ORDER BY o.order_date, o.id LIMIT 3;",
    ],
  },
  {
    id: 'c5-high-value-orders',
    title: 'High Value Orders',
    prompt: `Finance wants to double-check unusually large order lines. Find every order line whose value (\`quantity * unit_price\`) is **more than 90**, in orders that were **not cancelled**.

Columns, in order:

1. order \`id\`
2. \`order_date\`
3. customer \`first_name\`
4. customer \`last_name\`
5. book \`title\`
6. \`quantity\`
7. the line value, \`ROUND(quantity * unit_price, 2)\`

Sort by line value, highest first, then by order id.`,
    dataset: 'bookstore',
    solution: `SELECT o.id, o.order_date, c.first_name, c.last_name, b.title, oi.quantity,
       ROUND(oi.quantity * oi.unit_price, 2) AS line_value
FROM order_items oi
JOIN orders o    ON o.id = oi.order_id
JOIN customers c ON c.id = o.customer_id
JOIN books b     ON b.id = oi.book_id
WHERE o.status <> 'cancelled'
  AND oi.quantity * oi.unit_price > 90
ORDER BY line_value DESC, o.id;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Start from the order lines and join outwards: each line needs its order (date, status, customer) and its book (title).',
      'Four tables: `order_items` → `orders` → `customers`, and `order_items` → `books`. Filter on status and on the line value in WHERE.',
      `SELECT o.id, o.order_date, c.first_name, c.last_name, b.title, oi.quantity, ROUND(oi.quantity * oi.unit_price, 2) AS line_value
FROM order_items oi
JOIN orders o ON o.id = oi.order_id
JOIN customers c ON c.id = ___
JOIN books b ON b.id = ___
WHERE o.status <> 'cancelled' AND ___ > 90
ORDER BY line_value DESC, o.id;`,
    ],
    explanation: `Each joined row is one order line with its order, customer and book attached, so the WHERE clause can test the line's value and the order's status in one go. No aggregation is needed because the question is about individual lines.

Use \`unit_price\` (what the customer actually paid), not \`books.price\` (today's list price): discounted lines would otherwise be valued wrongly. And without the status filter, three cancelled lines slip into the audit.`,
    difficulty: 'medium',
    wrongAnswers: [
      'SELECT o.id, o.order_date, c.first_name, c.last_name, b.title, oi.quantity, ROUND(oi.quantity * oi.unit_price, 2) AS line_value FROM order_items oi JOIN orders o ON o.id = oi.order_id JOIN customers c ON c.id = o.customer_id JOIN books b ON b.id = oi.book_id WHERE oi.quantity * oi.unit_price > 90 ORDER BY line_value DESC, o.id;',
      "SELECT o.id, o.order_date, c.first_name, c.last_name, b.title, oi.quantity, ROUND(oi.quantity * b.price, 2) AS line_value FROM order_items oi JOIN orders o ON o.id = oi.order_id JOIN customers c ON c.id = o.customer_id JOIN books b ON b.id = oi.book_id WHERE o.status <> 'cancelled' AND oi.quantity * b.price > 90 ORDER BY line_value DESC, o.id;",
      "SELECT o.id, o.order_date, c.first_name, c.last_name, b.title, oi.quantity, ROUND(oi.quantity * oi.unit_price, 2) AS line_value FROM order_items oi JOIN orders o ON o.id = oi.order_id JOIN customers c ON c.id = o.customer_id JOIN books b ON b.id = oi.book_id WHERE o.status <> 'cancelled' AND oi.unit_price > 100 ORDER BY line_value DESC, o.id;",
    ],
  },
  {
    id: 'c5-specific-book-customers',
    title: 'Specific Book Customers',
    prompt: `The author of *Concurrency Without Tears* is giving a talk and wants to invite readers. List the customers who bought that book in an order that was **not cancelled**. Each customer should appear **once**, even if they bought it more than once.

Columns: customer \`id\`, \`first_name\`, \`last_name\`. Sort by last name, then first name, then id. Find the book by its title, not by its id.`,
    dataset: 'bookstore',
    solution: `SELECT DISTINCT c.id, c.first_name, c.last_name
FROM books b
JOIN order_items oi ON oi.book_id = b.id
JOIN orders o       ON o.id = oi.order_id
JOIN customers c    ON c.id = o.customer_id
WHERE b.title = 'Concurrency Without Tears'
  AND o.status <> 'cancelled'
ORDER BY c.last_name, c.first_name, c.id;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Walk from the book to the people: book → order lines → orders → customers.',
      'Filter on the title and on the order status in WHERE. A customer who bought the book twice produces two joined rows, so remove duplicates.',
      `SELECT DISTINCT c.id, c.first_name, c.last_name
FROM books b
JOIN order_items oi ON oi.book_id = b.id
JOIN orders o ON o.id = ___
JOIN customers c ON c.id = ___
WHERE b.title = 'Concurrency Without Tears' AND ___
ORDER BY c.last_name, c.first_name, c.id;`,
    ],
    explanation: `The join produces one row per order line for that book, so a repeat buyer appears once per purchase. DISTINCT collapses those to one row per customer, which is the actual question.

The status filter matters too: one customer only ever bought the book in a cancelled order, and inviting them as a "reader" would be awkward. Filtering by title rather than id keeps the query readable; in a real system you'd make sure titles are unique or filter on the id you looked up.`,
    difficulty: 'medium',
    wrongAnswers: [
      "SELECT c.id, c.first_name, c.last_name FROM books b JOIN order_items oi ON oi.book_id = b.id JOIN orders o ON o.id = oi.order_id JOIN customers c ON c.id = o.customer_id WHERE b.title = 'Concurrency Without Tears' AND o.status <> 'cancelled' ORDER BY c.last_name, c.first_name, c.id;",
      "SELECT DISTINCT c.id, c.first_name, c.last_name FROM books b JOIN order_items oi ON oi.book_id = b.id JOIN orders o ON o.id = oi.order_id JOIN customers c ON c.id = o.customer_id WHERE b.title = 'Concurrency Without Tears' ORDER BY c.last_name, c.first_name, c.id;",
      "SELECT DISTINCT c.id, c.first_name, c.last_name FROM books b JOIN order_items oi ON oi.book_id = b.id JOIN orders o ON o.id = oi.order_id JOIN customers c ON c.id = oi.order_id WHERE b.title = 'Concurrency Without Tears' AND o.status <> 'cancelled' ORDER BY c.last_name, c.first_name, c.id;",
    ],
  },
  {
    id: 'c5-referred-customers',
    title: 'Referred Customers',
    prompt: `Marketing wants to send a thank-you note to everyone who recommended the shop. For each customer who **was referred** by another customer, show who referred them.

Columns, in order:

1. the referred customer's \`first_name\`
2. the referred customer's \`last_name\`
3. the referred customer's \`joined_at\`
4. the referrer's \`first_name\`
5. the referrer's \`last_name\`
6. the referrer's \`email\`

Only referred customers appear. Sort by the referred customer's \`joined_at\`, then by the referred customer's id.`,
    dataset: 'bookstore',
    solution: `SELECT c.first_name, c.last_name, c.joined_at,
       r.first_name, r.last_name, r.email
FROM customers c
JOIN customers r ON r.id = c.referred_by
ORDER BY c.joined_at, c.id;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Both people are rows of `customers`, so join the table to itself with two aliases: the referred customer and the referrer.',
      'The referrer is the row whose `id` equals the referred customer\'s `referred_by`. An inner join leaves out customers who weren\'t referred.',
      `SELECT c.first_name, c.last_name, c.joined_at, r.first_name, r.last_name, r.email
FROM customers c
JOIN customers r ON r.id = c.___
ORDER BY c.joined_at, c.id;`,
    ],
    explanation: `Ten customers were referred, so the self-join returns ten rows. The direction of the ON condition is the whole question: \`r.id = c.referred_by\` means "r is the person c names as referrer". Swapping it to \`r.referred_by = c.id\` flips the roles, giving you each referrer next to the person *they* referred, with the wrong person's email.

An INNER JOIN is correct here: customers with a NULL \`referred_by\` have nobody to thank, so they should drop out. A LEFT JOIN would list all 50 customers.`,
    difficulty: 'easy',
    wrongAnswers: [
      'SELECT c.first_name, c.last_name, c.joined_at, r.first_name, r.last_name, r.email FROM customers c JOIN customers r ON r.referred_by = c.id ORDER BY c.joined_at, c.id;',
      'SELECT c.first_name, c.last_name, c.joined_at, r.first_name, r.last_name, r.email FROM customers c LEFT JOIN customers r ON r.id = c.referred_by ORDER BY c.joined_at, c.id;',
      'SELECT c.first_name, c.last_name, c.joined_at, r.first_name, r.last_name, r.email FROM customers c JOIN customers r ON r.id = c.id WHERE c.referred_by IS NOT NULL ORDER BY c.joined_at, c.id;',
    ],
  },
  {
    id: 'c5-readers-like-you',
    title: 'Readers Like You',
    prompt: `Build a simple "readers like you" list for **Ella Haddad** (customer id 20): every **other** customer who bought **at least one book that Ella also bought**.

Ignore cancelled orders **on both sides**: a book only counts as bought by Ella if it's in one of her non-cancelled orders, and another customer only counts if they bought it in a non-cancelled order. Each customer appears once, and Ella herself is not in the list.

Columns: customer \`id\`, \`first_name\`, \`last_name\`. Sort by last name, then first name, then id.`,
    dataset: 'bookstore',
    solution: `SELECT DISTINCT c.id, c.first_name, c.last_name
FROM orders o1
JOIN order_items i1 ON i1.order_id = o1.id
JOIN order_items i2 ON i2.book_id = i1.book_id
JOIN orders o2      ON o2.id = i2.order_id
JOIN customers c    ON c.id = o2.customer_id
WHERE o1.customer_id = 20
  AND o1.status <> 'cancelled'
  AND o2.status <> 'cancelled'
  AND o2.customer_id <> 20
ORDER BY c.last_name, c.first_name, c.id;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Think in two halves: Ella\'s purchases (her orders and their lines), and everyone\'s purchases (all orders and lines). The halves meet on `book_id`.',
      'Use `orders` and `order_items` twice each, with different aliases: `o1`/`i1` for Ella, `i2`/`o2` for the other buyers. Join `i2.book_id = i1.book_id`, then join `customers` to `o2`.',
      `SELECT DISTINCT c.id, c.first_name, c.last_name
FROM orders o1
JOIN order_items i1 ON i1.order_id = o1.id
JOIN order_items i2 ON i2.book_id = ___
JOIN orders o2 ON o2.id = i2.order_id
JOIN customers c ON c.id = o2.customer_id
WHERE o1.customer_id = 20 AND o1.status <> 'cancelled' AND ___ AND o2.customer_id <> 20
ORDER BY c.last_name, c.first_name, c.id;`,
    ],
    explanation: `This is a self-join on a *pair* of tables: the order/order-line chain appears twice, once for Ella and once for everyone else, connected through the shared \`book_id\`. Each condition in WHERE belongs to one side: \`o1\` filters Ella's purchases, \`o2\` filters the other buyers.

Every condition changes the answer here. Skip the status test on Ella's side and her cancelled orders bring in seven extra customers; skip it on the other side and two more appear. Leave out \`o2.customer_id <> 20\` and Ella recommends herself. Without DISTINCT, someone who shares several books with Ella appears once per shared purchase.`,
    difficulty: 'hard',
    wrongAnswers: [
      "SELECT c.id, c.first_name, c.last_name FROM orders o1 JOIN order_items i1 ON i1.order_id = o1.id JOIN order_items i2 ON i2.book_id = i1.book_id JOIN orders o2 ON o2.id = i2.order_id JOIN customers c ON c.id = o2.customer_id WHERE o1.customer_id = 20 AND o1.status <> 'cancelled' AND o2.status <> 'cancelled' AND o2.customer_id <> 20 ORDER BY c.last_name, c.first_name, c.id;",
      "SELECT DISTINCT c.id, c.first_name, c.last_name FROM orders o1 JOIN order_items i1 ON i1.order_id = o1.id JOIN order_items i2 ON i2.book_id = i1.book_id JOIN orders o2 ON o2.id = i2.order_id JOIN customers c ON c.id = o2.customer_id WHERE o1.customer_id = 20 AND o2.status <> 'cancelled' AND o2.customer_id <> 20 ORDER BY c.last_name, c.first_name, c.id;",
      "SELECT DISTINCT c.id, c.first_name, c.last_name FROM orders o1 JOIN order_items i1 ON i1.order_id = o1.id JOIN order_items i2 ON i2.book_id = i1.book_id JOIN orders o2 ON o2.id = i2.order_id JOIN customers c ON c.id = o2.customer_id WHERE o1.customer_id = 20 AND o1.status <> 'cancelled' AND o2.customer_id <> 20 ORDER BY c.last_name, c.first_name, c.id;",
      "SELECT DISTINCT c.id, c.first_name, c.last_name FROM orders o1 JOIN order_items i1 ON i1.order_id = o1.id JOIN order_items i2 ON i2.book_id = i1.book_id JOIN orders o2 ON o2.id = i2.order_id JOIN customers c ON c.id = o2.customer_id WHERE o1.customer_id = 20 AND o1.status <> 'cancelled' AND o2.status <> 'cancelled' ORDER BY c.last_name, c.first_name, c.id;",
    ],
  },
  {
    id: 'c5-same-price-books',
    title: 'Same Price Books',
    prompt: `The merchandising team wants to spot books that compete directly: two **different** books in the **same category** with **exactly the same price**. List each such pair **once**.

Columns, in order:

1. the category's \`name\`
2. the title of the book with the **lower** id
3. the title of the book with the **higher** id
4. the shared \`price\`

Sort by category name, then price, then the first title, then the second title.`,
    dataset: 'bookstore',
    solution: `SELECT c.name AS category, a.title AS first_title, b.title AS second_title, a.price
FROM books a
JOIN books b      ON b.category_id = a.category_id
                 AND b.price = a.price
                 AND a.id < b.id
JOIN categories c ON c.id = a.category_id
ORDER BY category, a.price, first_title, second_title;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Join `books` to itself so each result row holds two books. Then join `categories` once for the name.',
      'The pair condition has three parts: same `category_id`, same `price`, and `a.id < b.id` so each pair appears once and no book is paired with itself.',
      `SELECT c.name, a.title, b.title, a.price
FROM books a
JOIN books b ON b.category_id = a.category_id AND b.price = a.price AND a.id ___ b.id
JOIN categories c ON c.id = a.category_id
ORDER BY c.name, a.price, a.title, b.title;`,
    ],
    explanation: `\`a.id < b.id\` does two jobs: it rules out pairing a book with itself, and it keeps only one of the two mirror-image orderings of each pair, the one with the lower id first. With \`<>\` instead you'd get every pair twice (46 rows instead of 23).

The category join only needs one side, because both books share the category. Pairs add up quickly: four Science Fiction books cost 14.99, and four books make 4 × 3 / 2 = 6 pairs at that price alone.`,
    difficulty: 'medium',
    wrongAnswers: [
      'SELECT c.name, a.title, b.title, a.price FROM books a JOIN books b ON b.category_id = a.category_id AND b.price = a.price AND a.id <> b.id JOIN categories c ON c.id = a.category_id ORDER BY c.name, a.price, a.title, b.title;',
      'SELECT c.name, a.title, b.title, a.price FROM books a JOIN books b ON b.price = a.price AND a.id < b.id JOIN categories c ON c.id = a.category_id ORDER BY c.name, a.price, a.title, b.title;',
      'SELECT c.name, a.title, b.title, a.price FROM books a JOIN books b ON b.category_id = a.category_id AND b.price = a.price AND a.title < b.title JOIN categories c ON c.id = a.category_id ORDER BY c.name, a.price, a.title, b.title;',
    ],
  },
  {
    id: 'c5-multi-section-authors',
    title: 'Multi-Section Authors',
    prompt: `Which authors have written books in **more than one category**? These authors get featured in several sections of the shop.

Columns: author \`id\`, \`name\`. Each author once. Sort by name.`,
    dataset: 'bookstore',
    solution: `SELECT DISTINCT a.id, a.name
FROM authors a
JOIN books b1 ON b1.author_id = a.id
JOIN books b2 ON b2.author_id = a.id
             AND b2.category_id <> b1.category_id
ORDER BY a.name;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'An author qualifies if you can find **two of their books** whose categories differ. That\'s a self-join on `books`.',
      'Join `books b1` and `books b2` to the same author, with the extra condition that their `category_id` values are different. Then remove the duplicate author rows.',
      `SELECT DISTINCT a.id, a.name
FROM authors a
JOIN books b1 ON b1.author_id = a.id
JOIN books b2 ON b2.author_id = a.id AND b2.category_id ___ b1.category_id
ORDER BY a.name;`,
    ],
    explanation: `The self-join pairs up each author's books; the condition \`b2.category_id <> b1.category_id\` keeps only pairs from different categories. An author with books in three categories produces several such pairs, so DISTINCT is needed to list them once.

A tempting shortcut is \`b2.id <> b1.id\` ("two different books"), but that finds authors with at least two books, including Elias Varga and Grace Holloway, whose books are all in one category. Once you've learned GROUP BY, \`HAVING count(DISTINCT category_id) > 1\` is another way to answer this.`,
    difficulty: 'medium',
    wrongAnswers: [
      'SELECT a.id, a.name FROM authors a JOIN books b1 ON b1.author_id = a.id JOIN books b2 ON b2.author_id = a.id AND b2.category_id <> b1.category_id ORDER BY a.name;',
      'SELECT DISTINCT a.id, a.name FROM authors a JOIN books b1 ON b1.author_id = a.id JOIN books b2 ON b2.author_id = a.id AND b2.id <> b1.id ORDER BY a.name;',
      'SELECT DISTINCT a.id, a.name FROM authors a JOIN books b ON b.author_id = a.id ORDER BY a.name;',
    ],
  },
  {
    id: 'c5-expensive-books',
    title: 'Expensive Books',
    prompt: `Web Development (category id **15**) is the shop's premium-priced section. Which books are priced **higher than every Web Development book**?

Columns: book \`title\`, its category's \`name\`, \`price\`. Sort by price, highest first, then by title.

Solve it with joins only (no subqueries, no aggregate functions).`,
    dataset: 'bookstore',
    solution: `SELECT b.title, c.name AS category, b.price
FROM books b
JOIN categories c ON c.id = b.category_id
LEFT JOIN books w ON w.category_id = 15
                 AND w.price >= b.price
WHERE w.id IS NULL
ORDER BY b.price DESC, b.title;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Turn it around: a book is "more expensive than every Web Development book" when **no** Web Development book costs the same or more. "No such row exists" is an anti-join.',
      'LEFT JOIN a second copy of `books` (call it `w`), matching only Web Development books whose price is at least the book\'s price. Keep the books where nothing matched.',
      `SELECT b.title, c.name, b.price
FROM books b
JOIN categories c ON c.id = b.category_id
LEFT JOIN books w ON w.category_id = 15 AND w.price ___ b.price
WHERE w.id IS NULL
ORDER BY b.price DESC, b.title;`,
    ],
    explanation: `"Greater than every X" is the same as "there is no X that is greater than or equal". The LEFT JOIN looks for a Web Development book that would disqualify each book (same price or higher); \`w.id IS NULL\` keeps the books where none was found. Both conditions on \`w\` must be in ON: put \`w.category_id = 15\` in WHERE and the anti-join test can never succeed.

The comparison must be \`>=\`. With \`>\`, books priced exactly 44.99, the Web Development maximum, would wrongly count as "more expensive", including two Web Development books themselves. In later chapters you'll write this as \`price > (SELECT max(price) ...)\`, but the anti-join shows that joins alone can express "for all".`,
    difficulty: 'hard',
    wrongAnswers: [
      'SELECT b.title, c.name, b.price FROM books b JOIN categories c ON c.id = b.category_id LEFT JOIN books w ON w.category_id = 15 AND w.price > b.price WHERE w.id IS NULL ORDER BY b.price DESC, b.title;',
      'SELECT DISTINCT b.title, c.name, b.price FROM books b JOIN categories c ON c.id = b.category_id JOIN books w ON w.category_id = 15 AND w.price < b.price ORDER BY b.price DESC, b.title;',
      'SELECT b.title, c.name, b.price FROM books b JOIN categories c ON c.id = b.category_id LEFT JOIN books w ON w.price >= b.price WHERE w.category_id = 15 AND w.id IS NULL ORDER BY b.price DESC, b.title;',
    ],
  },
  {
    id: 'c5-trending-tech-books',
    title: 'Trending Tech Books',
    prompt: `Which Technology books sold in the **last two months of the data** (orders dated from 2024-11-01 to 2024-12-31, inclusive), ignoring **cancelled** orders?

"Technology" means the Technology category (id 3) **and everything below it** in the category tree: its sub-categories (Programming, Databases, Data Science) and their sub-categories (Web Development, under Programming).

Columns: book \`title\`, its category's \`name\`. Each book once. Sort by title.`,
    dataset: 'bookstore',
    solution: `SELECT DISTINCT b.title, c.name AS category
FROM orders o
JOIN order_items oi    ON oi.order_id = o.id
JOIN books b           ON b.id = oi.book_id
JOIN categories c      ON c.id = b.category_id
LEFT JOIN categories p ON p.id = c.parent_id
WHERE o.status <> 'cancelled'
  AND o.order_date BETWEEN '2024-11-01' AND '2024-12-31'
  AND (c.id = 3 OR c.parent_id = 3 OR p.parent_id = 3)
ORDER BY b.title;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'A book is "Technology" if its category is 3, its category\'s parent is 3, or its category\'s parent\'s parent is 3. To see the grandparent you need the category\'s parent row.',
      'Join `categories c` for the book\'s category and a second copy `categories p` for that category\'s parent (LEFT JOIN, since top-level categories have no parent). Then test `c.id`, `c.parent_id` and `p.parent_id`.',
      `SELECT DISTINCT b.title, c.name
FROM orders o
JOIN order_items oi ON oi.order_id = o.id
JOIN books b ON b.id = oi.book_id
JOIN categories c ON c.id = b.category_id
LEFT JOIN categories p ON p.id = ___
WHERE o.status <> 'cancelled' AND o.order_date BETWEEN '2024-11-01' AND '2024-12-31'
  AND (c.id = 3 OR c.parent_id = 3 OR ___ = 3)
ORDER BY b.title;`,
    ],
    explanation: `The category tree is three levels deep, so a book's category can sit up to two steps below Technology. The self-join on \`categories\` brings the parent row alongside, which exposes the grandparent id as \`p.parent_id\`. Testing only \`c.parent_id = 3\` misses *Modern CSS Layouts*, whose category (Web Development) hangs under Programming.

DISTINCT is needed because a popular book appears on several order lines in the period. If the tree could be any depth, you'd use a recursive CTE instead of one join per level.`,
    difficulty: 'hard',
    wrongAnswers: [
      "SELECT DISTINCT b.title, c.name FROM orders o JOIN order_items oi ON oi.order_id = o.id JOIN books b ON b.id = oi.book_id JOIN categories c ON c.id = b.category_id WHERE o.status <> 'cancelled' AND o.order_date BETWEEN '2024-11-01' AND '2024-12-31' AND c.parent_id = 3 ORDER BY b.title;",
      "SELECT b.title, c.name FROM orders o JOIN order_items oi ON oi.order_id = o.id JOIN books b ON b.id = oi.book_id JOIN categories c ON c.id = b.category_id LEFT JOIN categories p ON p.id = c.parent_id WHERE o.status <> 'cancelled' AND o.order_date BETWEEN '2024-11-01' AND '2024-12-31' AND (c.id = 3 OR c.parent_id = 3 OR p.parent_id = 3) ORDER BY b.title;",
      "SELECT DISTINCT b.title, c.name FROM orders o JOIN order_items oi ON oi.order_id = o.id JOIN books b ON b.id = oi.book_id JOIN categories c ON c.id = b.category_id LEFT JOIN categories p ON p.id = c.parent_id WHERE o.status <> 'cancelled' AND o.order_date BETWEEN '2024-11-01' AND '2024-12-31' AND p.parent_id = 3 ORDER BY b.title;",
    ],
  },
];
