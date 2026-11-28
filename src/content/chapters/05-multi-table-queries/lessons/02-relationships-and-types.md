Splitting data into tables creates **relationships** between them: a book belongs to an author, an order belongs to a customer. Every relationship has a shape, described by how many rows can sit at each end of it. That shape decides where the foreign key column goes, whether you need an extra table, and later, what a JOIN will return. It's worth getting the vocabulary straight now.

Here is the whole bookstore again. Each line is a relationship; the end marked "many" is where the foreign key column lives:

```widget
er-diagram
```

## One-to-many: the workhorse

One author writes **many** books; each book has **one** author. That's a **one-to-many** relationship, and it's by far the most common kind. The foreign key always goes on the "many" side: `books.author_id` points at `authors.id`.

```sql run
SELECT id, title, author_id
FROM books
WHERE author_id = 18;
```

Four books, one author. Why not put the link the other way round, with a list of book ids on the author's row? Because a cell holds one value (first normal form). A book has exactly one author, so a single `author_id` column on the book is enough. An author has any number of books, so that side can't hold the link.

The bookstore is full of one-to-many relationships:

| One | Many | Foreign key |
|---|---|---|
| publisher | books | `books.publisher_id` |
| category | books | `books.category_id` |
| customer | orders | `orders.customer_id` |
| order | order lines | `order_items.order_id` |
| book | reviews | `reviews.book_id` |

## One-to-one

Sometimes each row on one side matches **at most one** row on the other. A customer has at most one loyalty card; a card belongs to exactly one customer. You build this as a one-to-many whose foreign key is also **unique**, so the "many" can never be more than one. The neatest way is to make the foreign key the primary key of the second table:

```sql run db=empty
CREATE TABLE customers (
  id   INTEGER PRIMARY KEY,
  name TEXT NOT NULL
);

CREATE TABLE loyalty_cards (
  customer_id INTEGER PRIMARY KEY REFERENCES customers(id),
  card_number TEXT NOT NULL UNIQUE,
  points      INTEGER NOT NULL DEFAULT 0
);

INSERT INTO customers (id, name) VALUES (1, 'Ava Brown'), (2, 'Liam Tanaka');
INSERT INTO loyalty_cards (customer_id, card_number) VALUES (1, 'LC-0001');

SELECT * FROM loyalty_cards;
```

`REFERENCES customers(id)` declares the foreign key: the database refuses a card for a customer who doesn't exist. (The Foreign Key Constraint lesson covers it in detail.) Because `customer_id` is the primary key, a second card for customer 1 is rejected too. To see it, run the snippet once, then replace everything in the editor with `INSERT INTO loyalty_cards (customer_id, card_number) VALUES (1, 'LC-0002');` and run that on its own. The playground keeps its tables between runs, so the new statement hits the table you just built.

Why not just put `card_number` and `points` on `customers`? Often you should. One-to-one tables earn their place when the extra columns are optional for most rows, change at a different rate, or are sensitive and need separate access rules (salary details, medical data).

```exercise
c5-author-profiles
```

## Many-to-many and junction tables

An order contains many books, and a book appears in many orders. Neither side can hold the link (each would need a list), so a **many-to-many** relationship needs a table of its own: a **junction table** (also called a link, bridge or association table). Each of its rows pairs one order with one book.

In the bookstore that table is `order_items`. Each row says "this order contains this book", plus facts that belong to the *pair* rather than to either side: how many copies, and at what price.

```sql run
SELECT order_id, book_id, quantity, unit_price
FROM order_items
WHERE order_id = 160;
```

One order, four books. Change the filter to `WHERE book_id = 48` to look from the other side: one book, several orders.

Let's add something the bookstore doesn't have yet: tags. A book can carry many tags ("bestseller", "beginner-friendly") and a tag applies to many books. The junction table holds two foreign keys, and its primary key is the *pair*, so the same tag can't be attached to the same book twice:

```sql run db=empty
CREATE TABLE books (id INTEGER PRIMARY KEY, title TEXT NOT NULL);
CREATE TABLE tags  (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE);

CREATE TABLE book_tags (
  book_id INTEGER NOT NULL REFERENCES books(id),
  tag_id  INTEGER NOT NULL REFERENCES tags(id),
  PRIMARY KEY (book_id, tag_id)
);

INSERT INTO books VALUES (1, 'SQL from the Ground Up'), (2, 'Indexes Explained');
INSERT INTO tags  VALUES (1, 'beginner-friendly'), (2, 'bestseller'), (3, 'reference');
INSERT INTO book_tags VALUES (1, 1), (1, 2), (2, 2), (2, 3);

SELECT * FROM book_tags;
```

Book 1 has tags 1 and 2; tag 2 is on both books. Run `INSERT INTO book_tags VALUES (1, 2);` on its own in the same playground and the composite primary key refuses the duplicate pair. The output is only ids for now. In the next lesson a JOIN turns them into titles and tag names.

> [!TIP]
> Name junction tables after the two things they connect (`book_tags`, `course_students`) or after the real-world thing the pair represents (`order_items`, `enrollments`). The second style is better when the pair has facts of its own.

```exercise
c5-book-tags
```

## Self-referencing relationships

A foreign key can point back at its **own** table. Each employee has a manager, and managers are employees too, so `employees.manager_id` references `employees.id`. The bookstore has three of these:

- `employees.manager_id`: who you report to (a hierarchy four levels deep)
- `customers.referred_by`: which customer recommended you
- `categories.parent_id`: the category one level up the tree

```sql run
SELECT id, name, parent_id
FROM categories
ORDER BY id;
```

Read it as a tree. Categories with no parent are the top level; everything else hangs off one of them:

```text
Technology (3)
├── Programming (12)
│   └── Web Development (15)
├── Databases (13)
└── Data Science (14)
```

A self-reference is just a one-to-many relationship where both ends are the same table: one manager, many reports. Querying it needs a table joined to *itself*, which has its own lesson later in this chapter.

## Optional or mandatory?

The other half of a relationship's shape is whether it **must** exist. That's decided by whether the foreign key column allows NULL:

| Foreign key | Nullable? | Meaning |
|---|---|---|
| `books.author_id` | `NOT NULL` | Every book must have an author (mandatory) |
| `books.publisher_id` | nullable | Self-published books have no publisher (optional) |
| `orders.employee_id` | nullable | Online orders have no salesperson |
| `customers.referred_by` | nullable | Most customers found the shop on their own |

```sql run
SELECT id, order_date, employee_id, status
FROM orders
WHERE employee_id IS NULL
LIMIT 5;
```

NULL in a foreign key means "no related row", and a foreign key constraint doesn't check it. That's exactly what you want for an optional link.

Notice that this only controls the "many" side. A NOT NULL `author_id` guarantees every *book* has an author, but nothing guarantees every *author* has a book: authors 24 and 25 have none. "Each parent must have at least one child" can't be expressed with a foreign key; applications enforce it, or accept that it isn't guaranteed.

> [!NOTE]
> Design diagrams often draw these rules with **crow's foot** notation: a three-pronged "foot" marks the many end of a line, a single bar means exactly one, and a small circle means optional (zero is allowed). A line from `authors` to `books` with a bar at the author end and a circle-plus-foot at the book end reads "each book has exactly one author; an author has zero or more books".

> [!KEY]
> - **One-to-many** is the default: the foreign key goes on the "many" side.
> - **One-to-one** is a one-to-many whose foreign key is also unique (often the primary key).
> - **Many-to-many** needs a **junction table** holding two foreign keys, usually with the pair as its primary key; facts about the pair live there too.
> - **Self-referencing** foreign keys point at their own table and model hierarchies and chains.
> - A nullable foreign key makes the relationship **optional**; `NOT NULL` makes it **mandatory** for the child, never for the parent.
