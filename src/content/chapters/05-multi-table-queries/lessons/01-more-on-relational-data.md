In Chapter 1 you saw that `books` stores an `author_id`, not the author's name, and that this "store each fact once" idea is the heart of relational design. This chapter is about the other half of the deal: once facts live in separate tables, how do you put them back together in a query? Before learning the tools, it's worth seeing clearly *why* the data is split in the first place. The easiest way is to build the alternative and watch it go wrong.

## One big table

Imagine a shop that keeps all of its sales in a single spreadsheet-style table: one row per order line, with everything you might want to know copied onto that row.

```sql run db=empty
CREATE TABLE order_report (
  line_id        INTEGER PRIMARY KEY,
  order_id       INTEGER NOT NULL,
  order_date     TEXT NOT NULL,
  customer_name  TEXT NOT NULL,
  customer_email TEXT,
  book_title     TEXT NOT NULL,
  book_price     REAL NOT NULL,
  author_name    TEXT NOT NULL,
  quantity       INTEGER NOT NULL
);

INSERT INTO order_report VALUES
  (1, 501, '2024-02-03', 'Mila Reyes', 'mila.reyes@example.com', 'Orbit of Glass',    14.99, 'Elias Varga',  1),
  (2, 501, '2024-02-03', 'Mila Reyes', 'mila.reyes@example.com', 'The Last Signal',   14.99, 'Elias Varga',  1),
  (3, 502, '2024-02-10', 'Kai Brown',  'kai.brown@example.com',  'Orbit of Glass',    14.99, 'Elias Varga',  2),
  (4, 503, '2024-03-01', 'Mila Reyes', 'mila.reyes@example.com', 'Indexes Explained', 49.99, 'Priya Raman',  1),
  (5, 504, '2024-03-15', 'Kai Brown',  'kai.brown@example.com',  'Neon Tide',         14.99, 'Hana Sato',    1);

SELECT * FROM order_report;
```

It's easy to read, and every question about a sale can be answered from one row. But look at how often the same facts repeat: Mila Reyes's email appears three times, the price of *Orbit of Glass* twice, the name Elias Varga three times. Every copy is a chance for the copies to disagree.

## Three ways a copy goes wrong

These problems are known as **anomalies**. They aren't rare edge cases; they happen the first time anyone changes data.

### Update anomaly

Mila changes her email. Someone updates "her row", but she doesn't have *a* row; she has three:

```sql run db=empty
CREATE TABLE order_report (line_id INTEGER PRIMARY KEY, order_id INTEGER, customer_name TEXT, customer_email TEXT, book_title TEXT);
INSERT INTO order_report VALUES
  (1, 501, 'Mila Reyes', 'mila.reyes@example.com', 'Orbit of Glass'),
  (2, 501, 'Mila Reyes', 'mila.reyes@example.com', 'The Last Signal'),
  (4, 503, 'Mila Reyes', 'mila.reyes@example.com', 'Indexes Explained');

-- The support tool updates the order the customer called about:
UPDATE order_report SET customer_email = 'mila@reyes.example' WHERE order_id = 503;

SELECT DISTINCT customer_name, customer_email FROM order_report;
```

Mila now has two email addresses, and nothing in the table says which one is current. The database did exactly what it was told; the *design* allowed the contradiction.

### Insert anomaly

The shop signs a new author and adds her first book to the catalogue. Where does it go? Every row in `order_report` is an order line, and `order_id`, `order_date`, `customer_name` and `quantity` are all required. You can't record a book that nobody has bought yet without inventing a fake order:

```sql
-- Not possible without lying about an order:
INSERT INTO order_report (book_title, book_price, author_name)
VALUES ('Data Cleaning Cookbook', 39.99, 'Priya Raman');   -- fails: order_id is NOT NULL
```

### Delete anomaly

Kai Brown cancels order 504, so its line is deleted. That line was the only place the table mentioned *Neon Tide*, its price and its author. Deleting a sale quietly deleted the catalogue entry too:

```sql run db=empty
CREATE TABLE order_report (line_id INTEGER PRIMARY KEY, order_id INTEGER, book_title TEXT, book_price REAL, author_name TEXT);
INSERT INTO order_report VALUES
  (3, 502, 'Orbit of Glass', 14.99, 'Elias Varga'),
  (5, 504, 'Neon Tide',      14.99, 'Hana Sato');

DELETE FROM order_report WHERE order_id = 504;

-- What do we know about Neon Tide now?
SELECT * FROM order_report WHERE book_title = 'Neon Tide';
```

No rows. The fact "Neon Tide costs 14.99 and was written by Hana Sato" was never stored on its own, so it vanished with the sale.

```exercise
c5-fix-update-anomaly
```

## The fix: one table per kind of thing

All three anomalies have the same cause: one table describes several different *things* (customers, books, authors, orders) at once. Split it so that each table describes exactly one kind of thing, and each fact is stored in exactly one row:

```text
customers (id, first_name, last_name, email, ...)
authors   (id, name, ...)
books     (id, title, price, author_id → authors)
orders    (id, customer_id → customers, order_date, status)
order_items (id, order_id → orders, book_id → books, quantity, unit_price)
```

That is the bookstore database. A customer's email lives in one row of `customers`, however many orders she places. Changing it is a one-row update. A book exists in `books` whether or not anyone has bought it, and cancelling an order can't erase it.

```sql run
SELECT id, first_name, last_name, email FROM customers WHERE id = 26;
```

```sql run
SELECT id, order_date, status FROM orders WHERE customer_id = 26;
```

Mila Reyes (customer 26) appears once in `customers` and her orders point at her by id. The price you pay for this is that answering "show each order with the customer's email" now needs data from two tables. Putting it back together is what JOINs do, and they're two lessons away.

## Normal forms in plain language

Database designers describe "how well split" a design is with **normal forms**. There are several; the first three cover nearly everything you'll meet in practice. Each one builds on the previous.

**First normal form (1NF): one value per cell, and every row identifiable.** No lists squeezed into a column and no repeating groups of columns. These both break 1NF:

```text
books (id, title, authors)                 authors = 'Priya Raman, Arjun Mehta'
books (id, title, tag1, tag2, tag3)        what happens with a fourth tag?
```

You can't search, count or link the individual values reliably. The fix is rows, not more columns: one row per book-author or book-tag pair, in their own table (next lesson shows how).

**Second normal form (2NF): every non-key column depends on the *whole* key.** This only matters when the primary key has more than one column. Suppose `order_items` were keyed by `(order_id, book_id)` and also stored `book_title`. The title depends on `book_id` alone; it has nothing to do with the order. So it's repeated on every line that sells that book, and it belongs in `books`.

**Third normal form (3NF): non-key columns depend on the key and nothing else.** Suppose `books` stored `publisher_id` *and* `publisher_country`. The country is a fact about the publisher, not the book; it depends on `publisher_id`, which isn't the key of `books`. Every book from the same publisher would carry its own copy of the country. It belongs in `publishers`.

A classic summary: every non-key column should describe **the key, the whole key, and nothing but the key**. If a column describes something else, that something else deserves its own table.

> [!TIP]
> When designing a table, ask of each column: "If this value changed, how many rows would I have to update?" If the answer is "more than one", the column probably belongs in a different table.

## When teams denormalise on purpose

Normalising is the right default for the tables an application writes to. But copying data is sometimes the correct choice, as long as it's deliberate.

**Facts frozen in time.** Look at the prices on one book's order lines:

```sql run
SELECT order_id, quantity, unit_price
FROM order_items
WHERE book_id = 38;
```

*Clean Functions* is listed at 54.99 in `books`, yet some lines show 49.49. `order_items.unit_price` looks like a copy of `books.price`, but it isn't the same fact: it's *the price this customer paid on that day*. If the list price changes next month, old invoices must not change with it. Storing it on the line is correct design, not duplication.

**Reporting and analytics.** Data warehouses often store wide, pre-joined tables because they're loaded in batches, read millions of times and rarely updated row by row. The anomalies above matter much less when nobody edits individual rows.

**Speed.** A busy app might store an order's total on the `orders` row instead of adding up its lines every time. That's faster to read, but now two places hold the same information, and something (application code or a trigger) must keep them in sync forever.

> [!WARNING]
> Denormalised data drifts. Every copy needs an owner: a clear answer to "what updates this, and when?" If nobody can answer that, don't copy the data; join to it.

> [!KEY]
> - Putting everything in one table causes **update, insert and delete anomalies**: contradictory copies, facts you can't record, facts you lose by accident.
> - Fix it by giving each kind of thing its own table and linking tables with keys, so each fact lives in one row.
> - **1NF**: one value per cell. **2NF**: depend on the whole key. **3NF**: depend on nothing but the key.
> - Denormalise only on purpose: historical facts (like `unit_price`), reporting tables, or measured performance needs, with a plan to keep copies correct.
