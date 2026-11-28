import type { Exercise } from '../../types';

export const exercises: Exercise[] = [
  // ── Lesson 1: Creating Tables ──────────────────────────────────────────────
  {
    id: 'c4-create-shelves',
    title: 'Shelves for the shop floor',
    prompt: `Create a table called \`shelves\` with these columns, in this order:

| column | type | rules |
|---|---|---|
| \`id\` | INTEGER | primary key, generated automatically |
| \`label\` | TEXT | required |
| \`floor\` | INTEGER | required |
| \`capacity\` | INTEGER | optional; **40** when not given |`,
    dataset: 'empty',
    solution: `CREATE TABLE shelves (
  id       INTEGER PRIMARY KEY,
  label    TEXT NOT NULL,
  floor    INTEGER NOT NULL,
  capacity INTEGER DEFAULT 40
);`,
    check: {
      kind: 'state',
      probes: [
        { sql: "SELECT name, \"notnull\", pk FROM pragma_table_info('shelves') ORDER BY cid", label: 'shelves has id (primary key), label and floor (required) and capacity' },
        { sql: "INSERT INTO shelves (label, floor) VALUES ('A1', 0)", label: 'a shelf with only a label and a floor can be added' },
        { sql: 'SELECT id, label, floor, capacity FROM shelves', label: 'the id is generated and capacity defaults to 40' },
        { sql: 'INSERT INTO shelves (floor) VALUES (1)', label: 'label is required (NOT NULL)' },
        { sql: "INSERT INTO shelves (label) VALUES ('B2')", label: 'floor is required (NOT NULL)' },
      ],
    },
    hints: [
      'One CREATE TABLE statement: each column is `name TYPE constraints`, separated by commas.',
      'Required columns get `NOT NULL`; a fallback value is `DEFAULT 40`; the generated id is `INTEGER PRIMARY KEY`.',
      'CREATE TABLE shelves (\n  id INTEGER PRIMARY KEY,\n  label TEXT ___,\n  floor INTEGER ___,\n  capacity INTEGER ___\n);',
    ],
    explanation:
      'Each rule from the specification became a constraint, so the database enforces it for every program that ever writes to `shelves`. Note the exact spelling `INTEGER PRIMARY KEY`: `INT PRIMARY KEY` would not generate ids, and the new shelf would get `NULL` as its id.',
    difficulty: 'easy',
    wrongAnswers: [
      'CREATE TABLE shelves (id INTEGER PRIMARY KEY, label TEXT NOT NULL, floor INTEGER, capacity INTEGER DEFAULT 40);',
      'CREATE TABLE shelves (id INTEGER PRIMARY KEY, label TEXT NOT NULL, floor INTEGER NOT NULL, capacity INTEGER);',
      'CREATE TABLE shelves (id INT PRIMARY KEY, label TEXT NOT NULL, floor INTEGER NOT NULL, capacity INTEGER DEFAULT 40);',
      'CREATE TABLE shelf (id INTEGER PRIMARY KEY, label TEXT NOT NULL, floor INTEGER NOT NULL, capacity INTEGER DEFAULT 40);',
    ],
  },
  {
    id: 'c4-snapshot-table',
    title: "Snapshot of the children's books",
    prompt: `Using a single \`CREATE TABLE ... AS SELECT\`, create a table \`kids_catalogue\` holding the \`id\`, \`title\` and \`price\` (those three columns, in that order) of every book in the Children category (\`category_id = 4\`).`,
    dataset: 'bookstore',
    solution: `CREATE TABLE kids_catalogue AS
SELECT id, title, price
FROM books
WHERE category_id = 4;`,
    check: {
      kind: 'state',
      probes: [
        { sql: "SELECT type FROM sqlite_schema WHERE name = 'kids_catalogue'", label: 'kids_catalogue is a table' },
        { sql: "SELECT name FROM pragma_table_info('kids_catalogue') ORDER BY cid", label: 'kids_catalogue has exactly the columns id, title, price' },
        { sql: 'SELECT * FROM kids_catalogue ORDER BY id', label: "it contains the four children's books" },
      ],
    },
    hints: [
      'Write the SELECT that returns the rows you want first, then put `CREATE TABLE kids_catalogue AS` in front of it.',
      'Select only the three columns, and filter with `WHERE category_id = 4`.',
      'CREATE TABLE kids_catalogue AS\nSELECT ___, ___, ___\nFROM books\nWHERE ___;',
    ],
    explanation:
      'CTAS takes its column names and data from the query. Remember what it leaves behind: `kids_catalogue.id` is a plain `INT` column, not a primary key, and none of the `NOT NULL` or `CHECK` rules of `books` came along. A view (`CREATE VIEW`) would look similar but stores no data — it re-runs the query every time, so it is not a snapshot.',
    difficulty: 'easy',
    wrongAnswers: [
      'CREATE TABLE kids_catalogue AS SELECT * FROM books WHERE category_id = 4;',
      'CREATE VIEW kids_catalogue AS SELECT id, title, price FROM books WHERE category_id = 4;',
      'CREATE TABLE kids_catalogue AS SELECT id, title, price FROM books WHERE category_id = 1;',
      'CREATE TABLE kids_catalogue (id INTEGER PRIMARY KEY, title TEXT, price REAL);',
    ],
  },

  // ── Lesson 2: Data Types in SQLite ─────────────────────────────────────────
  {
    id: 'c4-keep-leading-zeros',
    title: 'Keep the leading zeros',
    prompt: `Create a table \`addresses\` with columns \`id\` (INTEGER PRIMARY KEY), \`street\`, \`postal_code\` and \`country\`.

Postal codes such as \`'02134'\` (USA) or \`'SW1A 2AA'\` (UK) must be stored **as text, exactly as written** — even when a careless program sends one as a number. Choose the declared types so that this happens.`,
    dataset: 'empty',
    solution: `CREATE TABLE addresses (
  id          INTEGER PRIMARY KEY,
  street      TEXT,
  postal_code TEXT,
  country     TEXT
);`,
    check: {
      kind: 'state',
      probes: [
        {
          sql: "INSERT INTO addresses (street, postal_code, country) VALUES ('1 Main St', '02134', 'USA'), ('10 Downing St', 'SW1A 2AA', 'UK')",
          label: 'addresses can be inserted',
        },
        { sql: "INSERT INTO addresses (street, postal_code, country) VALUES ('5 Harbour Rd', 2000, 'Australia')", label: 'a postal code sent as a number can be inserted' },
        { sql: 'SELECT id, postal_code, typeof(postal_code) FROM addresses', label: 'postal codes are stored as text, leading zeros intact' },
      ],
    },
    hints: [
      'Which affinity keeps text as text — and turns a number into text?',
      'Only a declared type containing CHAR, CLOB or TEXT gets TEXT affinity. Beware of `STRING`: it gets NUMERIC affinity.',
      'CREATE TABLE addresses (id INTEGER PRIMARY KEY, street TEXT, postal_code ___, country TEXT);',
    ],
    explanation:
      "With TEXT affinity, `'02134'` stays exactly as typed and the number `2000` is converted to the text `'2000'`. `INTEGER`, `NUMERIC` and the innocent-looking `STRING` all turn `'02134'` into the number 2134, and a column with no type stores `2000` as a number. Rule of thumb: if you would never add two of them together, it is text.",
    difficulty: 'easy',
    wrongAnswers: [
      'CREATE TABLE addresses (id INTEGER PRIMARY KEY, street TEXT, postal_code INTEGER, country TEXT);',
      'CREATE TABLE addresses (id INTEGER PRIMARY KEY, street TEXT, postal_code STRING, country TEXT);',
      'CREATE TABLE addresses (id INTEGER PRIMARY KEY, street TEXT, postal_code NUMERIC, country TEXT);',
      'CREATE TABLE addresses (id INTEGER PRIMARY KEY, street TEXT, postal_code, country TEXT);',
    ],
  },
  {
    id: 'c4-strict-counts',
    title: 'Counts that must be numbers',
    prompt: `Create a **STRICT** table \`stock_counts\` with three required (NOT NULL) columns:

- \`book_id\` — an integer
- \`counted_on\` — text (an ISO date)
- \`quantity\` — an integer

The table must reject a quantity of the wrong type, such as \`'twelve'\` or \`2.5\`, instead of storing it.`,
    dataset: 'empty',
    solution: `CREATE TABLE stock_counts (
  book_id    INTEGER NOT NULL,
  counted_on TEXT    NOT NULL,
  quantity   INTEGER NOT NULL
) STRICT;`,
    check: {
      kind: 'state',
      probes: [
        {
          sql: "INSERT INTO stock_counts (book_id, counted_on, quantity) VALUES (1, '2025-01-05', 12), (2, '2025-01-05', '15')",
          label: "valid counts are accepted (including '15', which converts exactly)",
        },
        { sql: 'SELECT book_id, counted_on, quantity, typeof(quantity) FROM stock_counts', label: 'quantities are stored as integers' },
        { sql: "INSERT INTO stock_counts (book_id, counted_on, quantity) VALUES (3, '2025-01-05', 'twelve')", label: "'twelve' is rejected as a quantity" },
        { sql: "INSERT INTO stock_counts (book_id, counted_on, quantity) VALUES (4, '2025-01-05', 2.5)", label: '2.5 is rejected as a quantity' },
        { sql: "INSERT INTO stock_counts (book_id, counted_on, quantity) VALUES (5, '2025-01-05', NULL)", label: 'quantity is required (NOT NULL)' },
      ],
    },
    hints: [
      'An ordinary table stores `twelve` happily as text. Which keyword makes SQLite enforce the declared types?',
      'Write `STRICT` after the closing parenthesis of the column list. Strict tables accept INTEGER, REAL, TEXT, BLOB and ANY.',
      'CREATE TABLE stock_counts (\n  book_id INTEGER NOT NULL,\n  counted_on TEXT NOT NULL,\n  quantity ___ NOT NULL\n) ___;',
    ],
    explanation:
      "In a STRICT table, SQLite still converts a value when the conversion is lossless (`'15'` becomes 15), but raises *cannot store TEXT value in INTEGER column* for `'twelve'` and refuses the fractional `2.5`. Without `STRICT`, both would be stored, and every report summing `quantity` would quietly go wrong. Declaring `quantity ANY` or `REAL` would defeat the purpose.",
    difficulty: 'medium',
    wrongAnswers: [
      'CREATE TABLE stock_counts (book_id INTEGER NOT NULL, counted_on TEXT NOT NULL, quantity INTEGER NOT NULL);',
      'CREATE TABLE stock_counts (book_id INTEGER NOT NULL, counted_on TEXT NOT NULL, quantity REAL NOT NULL) STRICT;',
      'CREATE TABLE stock_counts (book_id INTEGER NOT NULL, counted_on TEXT NOT NULL, quantity INTEGER) STRICT;',
      'CREATE TABLE stock_counts (book_id INTEGER NOT NULL, counted_on TEXT NOT NULL, quantity ANY NOT NULL) STRICT;',
    ],
  },

  // ── Lesson 3: Common Data Types ────────────────────────────────────────────
  {
    id: 'c4-tag-length',
    title: 'Tags with a length limit',
    prompt: `Create a table \`book_tags\` with:

- \`id\` — INTEGER PRIMARY KEY
- \`book_id\` — integer, required
- \`tag\` — text, required, **at most 20 characters**

The length limit must be **enforced by the database**: a 21-character tag is an error, a 20-character tag is fine.`,
    dataset: 'empty',
    solution: `CREATE TABLE book_tags (
  id      INTEGER PRIMARY KEY,
  book_id INTEGER NOT NULL,
  tag     VARCHAR(20) NOT NULL CHECK (length(tag) <= 20)
);`,
    check: {
      kind: 'state',
      probes: [
        {
          sql: "INSERT INTO book_tags (book_id, tag) VALUES (1, 'cozy-mystery'), (1, 'exactly-twenty-chars')",
          label: 'tags of up to 20 characters are accepted',
        },
        { sql: 'SELECT book_id, tag FROM book_tags', label: 'the accepted tags are stored' },
        { sql: "INSERT INTO book_tags (book_id, tag) VALUES (2, 'twenty-one-characters')", label: 'a 21-character tag is rejected' },
        { sql: 'INSERT INTO book_tags (book_id, tag) VALUES (2, NULL)', label: 'tag is required (NOT NULL)' },
        { sql: "INSERT INTO book_tags (book_id, tag) VALUES (NULL, 'poetry')", label: 'book_id is required (NOT NULL)' },
      ],
    },
    hints: [
      'SQLite ignores the number in `VARCHAR(20)`. What kind of constraint can test a value with a function?',
      'Use `CHECK (length(tag) <= 20)` — and `NOT NULL`, because a CHECK lets NULL through.',
      'CREATE TABLE book_tags (\n  id INTEGER PRIMARY KEY,\n  book_id INTEGER NOT NULL,\n  tag TEXT NOT NULL CHECK (___)\n);',
    ],
    explanation:
      '`VARCHAR(20)` alone documents the intent but stores a 32-character tag without complaint. The `CHECK` is what enforces it. Watch the boundary: "at most 20" is `<= 20`; `< 20` would reject a perfectly valid 20-character tag. `length()` counts characters, so accented letters count as one each.',
    difficulty: 'medium',
    wrongAnswers: [
      'CREATE TABLE book_tags (id INTEGER PRIMARY KEY, book_id INTEGER NOT NULL, tag VARCHAR(20) NOT NULL);',
      'CREATE TABLE book_tags (id INTEGER PRIMARY KEY, book_id INTEGER NOT NULL, tag TEXT NOT NULL CHECK (length(tag) < 20));',
      'CREATE TABLE book_tags (id INTEGER PRIMARY KEY, book_id INTEGER NOT NULL, tag TEXT CHECK (length(tag) <= 20));',
    ],
  },

  // ── Lesson 4: More on Numeric Types ────────────────────────────────────────
  {
    id: 'c4-price-in-cents',
    title: 'Prices in cents',
    prompt: `The payment provider wants prices as whole numbers of cents. For every Mystery book (\`category_id = 5\`), return:

1. \`id\`
2. \`title\`
3. \`price_cents\` — the price as an integer number of cents (18.99 → 1899)

Sort by \`id\`.`,
    dataset: 'bookstore',
    solution: `SELECT id,
       title,
       CAST(ROUND(price * 100) AS INTEGER) AS price_cents
FROM books
WHERE category_id = 5
ORDER BY id;`,
    check: { kind: 'result', ordered: true },
    hints: [
      'Multiply by 100 to get cents — but look at what `18.99 * 100` really is in floating point.',
      '`CAST(... AS INTEGER)` truncates. Round first, then cast.',
      'SELECT id, title, CAST(___(price * 100) AS INTEGER) AS price_cents FROM books WHERE category_id = 5 ORDER BY id;',
    ],
    explanation:
      '`18.99 * 100` is `1898.9999999999998`, and `CAST` simply chops off the fraction, giving 1898 — a cent short. Rounding to the nearest whole number first gives exactly 1899. `ROUND(price) * 100` is a different mistake: it rounds to whole *dollars* before converting.',
    difficulty: 'medium',
    wrongAnswers: [
      'SELECT id, title, CAST(price * 100 AS INTEGER) AS price_cents FROM books WHERE category_id = 5 ORDER BY id;',
      'SELECT id, title, CAST(price AS INTEGER) * 100 AS price_cents FROM books WHERE category_id = 5 ORDER BY id;',
      'SELECT id, title, ROUND(price) * 100 AS price_cents FROM books WHERE category_id = 5 ORDER BY id;',
    ],
  },
  {
    id: 'c4-refunds-in-cents',
    title: 'Refunds in cents',
    prompt: `Create a table \`refunds\` that stores money as **integer cents**:

- \`id\` — INTEGER PRIMARY KEY
- \`order_id\` — integer, required
- \`amount_cents\` — integer, required, must be **greater than zero**

Then record two refunds: order **17** was refunded **$12.99** and order **23** was refunded **$0.10**.`,
    dataset: 'empty',
    solution: `CREATE TABLE refunds (
  id           INTEGER PRIMARY KEY,
  order_id     INTEGER NOT NULL,
  amount_cents INTEGER NOT NULL CHECK (amount_cents > 0)
);

INSERT INTO refunds (order_id, amount_cents) VALUES
  (17, 1299),
  (23, 10);`,
    check: {
      kind: 'state',
      probes: [
        { sql: 'SELECT order_id, amount_cents, typeof(amount_cents) FROM refunds', label: 'the two refunds are stored as integer cents (1299 and 10)' },
        { sql: 'INSERT INTO refunds (order_id, amount_cents) VALUES (30, 0)', label: 'a zero refund is rejected (amount_cents > 0)' },
        { sql: 'INSERT INTO refunds (order_id, amount_cents) VALUES (31, NULL)', label: 'amount_cents is required (NOT NULL)' },
      ],
    },
    hints: [
      'Two statements: CREATE TABLE, then INSERT. Convert the dollar amounts to cents in your head.',
      'Declare `amount_cents INTEGER NOT NULL CHECK (amount_cents > 0)`. $12.99 is 1299 cents; $0.10 is 10 cents.',
      'CREATE TABLE refunds (id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL, amount_cents INTEGER NOT NULL CHECK (___));\nINSERT INTO refunds (order_id, amount_cents) VALUES (17, ___), (23, ___);',
    ],
    explanation:
      'Integer cents make every sum exact: adding a million refunds never drifts by a fraction of a cent. Declaring the column `REAL` would store 1299 as the floating-point 1299.0, losing that guarantee, and storing `12.99` in an integer-cents column mixes units — the worst of both worlds. The `CHECK` stops zero or negative refunds, which are almost always bugs.',
    difficulty: 'medium',
    wrongAnswers: [
      'CREATE TABLE refunds (id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL, amount_cents INTEGER NOT NULL CHECK (amount_cents > 0));\nINSERT INTO refunds (order_id, amount_cents) VALUES (17, 12.99), (23, 0.10);',
      'CREATE TABLE refunds (id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL, amount_cents REAL NOT NULL CHECK (amount_cents > 0));\nINSERT INTO refunds (order_id, amount_cents) VALUES (17, 1299), (23, 10);',
      'CREATE TABLE refunds (id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL, amount_cents INTEGER NOT NULL);\nINSERT INTO refunds (order_id, amount_cents) VALUES (17, 1299), (23, 10);',
      'CREATE TABLE refunds (id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL, amount_cents INTEGER NOT NULL CHECK (amount_cents > 0));\nINSERT INTO refunds (order_id, amount_cents) VALUES (17, 1299), (23, 1);',
    ],
  },

  // ── Lesson 5: Temporal Data Types ──────────────────────────────────────────
  {
    id: 'c4-audit-log',
    title: 'Timestamp every action',
    prompt: `Create a table \`audit_log\` with:

- \`id\` — INTEGER PRIMARY KEY
- \`action\` — text, required
- \`logged_at\` — text, required, which the database fills in automatically with the **current UTC date and time** (\`'YYYY-MM-DD HH:MM:SS'\`) when an insert doesn't supply it

An application should be able to write just \`INSERT INTO audit_log (action) VALUES ('login');\`.`,
    dataset: 'empty',
    solution: `CREATE TABLE audit_log (
  id        INTEGER PRIMARY KEY,
  action    TEXT NOT NULL,
  logged_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);`,
    check: {
      kind: 'state',
      probes: [
        { sql: "INSERT INTO audit_log (action) VALUES ('login')", label: 'a row can be inserted with only an action' },
        {
          sql: "SELECT action, typeof(logged_at), datetime(logged_at) IS logged_at AS iso_date_time, abs(unixepoch(logged_at) - unixepoch()) <= 5 AS is_now FROM audit_log",
          label: 'logged_at defaults to the current UTC date and time',
        },
        { sql: "INSERT INTO audit_log (action, logged_at) VALUES ('logout', NULL)", label: 'logged_at is required (NOT NULL)' },
        { sql: "INSERT INTO audit_log (logged_at) VALUES ('2025-01-01 10:00:00')", label: 'action is required (NOT NULL)' },
      ],
    },
    hints: [
      'The value comes from a `DEFAULT`. Which keyword reads the current date *and* time?',
      '`CURRENT_TIMESTAMP` gives `YYYY-MM-DD HH:MM:SS` in UTC; `CURRENT_DATE` gives only the date.',
      'CREATE TABLE audit_log (\n  id INTEGER PRIMARY KEY,\n  action TEXT NOT NULL,\n  logged_at TEXT NOT NULL DEFAULT ___\n);',
    ],
    explanation:
      "`DEFAULT CURRENT_TIMESTAMP` lets the database, not every caller, decide the time — consistently and in UTC. `DEFAULT (datetime('now'))` is an equivalent spelling. `CURRENT_DATE` would lose the time, and `DEFAULT 'now'` would store the three-letter word *now*. Without `NOT NULL`, a caller could still explicitly insert a row with no timestamp.",
    difficulty: 'medium',
    wrongAnswers: [
      'CREATE TABLE audit_log (id INTEGER PRIMARY KEY, action TEXT NOT NULL, logged_at TEXT NOT NULL);',
      'CREATE TABLE audit_log (id INTEGER PRIMARY KEY, action TEXT NOT NULL, logged_at TEXT NOT NULL DEFAULT CURRENT_DATE);',
      "CREATE TABLE audit_log (id INTEGER PRIMARY KEY, action TEXT NOT NULL, logged_at TEXT NOT NULL DEFAULT 'now');",
      'CREATE TABLE audit_log (id INTEGER PRIMARY KEY, action TEXT NOT NULL, logged_at TEXT DEFAULT CURRENT_TIMESTAMP);',
    ],
  },

  // ── Lesson 6: CHECK Constraints ────────────────────────────────────────────
  {
    id: 'c4-shipment-rules',
    title: 'Shipment rules',
    prompt: `Create a table \`shipments\`:

| column | rules |
|---|---|
| \`id\` | INTEGER PRIMARY KEY |
| \`order_id\` | integer, required |
| \`weight_grams\` | integer, required, greater than 0 — a constraint named **\`positive_weight\`** |
| \`shipped_on\` | text date, required |
| \`delivered_on\` | text date, optional (NULL while the parcel is in transit) |

Plus a table-level rule named **\`delivered_after_shipped\`**: a delivery date may not be earlier than the shipping date (same-day delivery is fine).`,
    dataset: 'empty',
    solution: `CREATE TABLE shipments (
  id           INTEGER PRIMARY KEY,
  order_id     INTEGER NOT NULL,
  weight_grams INTEGER NOT NULL CONSTRAINT positive_weight CHECK (weight_grams > 0),
  shipped_on   TEXT NOT NULL,
  delivered_on TEXT,
  CONSTRAINT delivered_after_shipped CHECK (delivered_on >= shipped_on)
);`,
    check: {
      kind: 'state',
      probes: [
        {
          sql: "INSERT INTO shipments (order_id, weight_grams, shipped_on, delivered_on) VALUES (1, 850, '2025-01-06', NULL), (2, 1200, '2025-01-06', '2025-01-06'), (3, 300, '2025-01-06', '2025-01-09')",
          label: 'in-transit (NULL), same-day and later deliveries are accepted',
        },
        { sql: 'SELECT order_id, weight_grams, shipped_on, delivered_on FROM shipments', label: 'the accepted shipments are stored' },
        {
          sql: "SELECT instr(sql, 'positive_weight') > 0 AS has_positive_weight, instr(sql, 'delivered_after_shipped') > 0 AS has_delivered_after_shipped FROM sqlite_schema WHERE name = 'shipments'",
          label: 'the constraints are named positive_weight and delivered_after_shipped',
        },
        { sql: "INSERT INTO shipments (order_id, weight_grams, shipped_on, delivered_on) VALUES (4, 500, '2025-01-06', '2025-01-05')", label: 'delivery before shipping is rejected' },
        { sql: "INSERT INTO shipments (order_id, weight_grams, shipped_on) VALUES (5, 0, '2025-01-06')", label: 'a weight of 0 is rejected' },
        { sql: 'INSERT INTO shipments (order_id, weight_grams, shipped_on) VALUES (6, 400, NULL)', label: 'shipped_on is required (NOT NULL)' },
      ],
    },
    hints: [
      'One rule is about a single column (put it next to `weight_grams`); the other compares two columns (put it after all the columns).',
      'Name a rule with `CONSTRAINT name CHECK (...)`. A CHECK that evaluates to NULL passes — which is exactly what you want for an in-transit parcel.',
      'weight_grams INTEGER NOT NULL CONSTRAINT positive_weight CHECK (___),\n...\nCONSTRAINT delivered_after_shipped CHECK (___)',
    ],
    explanation:
      'Here the NULL loophole works *for* you: while `delivered_on` is NULL, `delivered_on >= shipped_on` is NULL, so the in-transit row is accepted, and the rule kicks in as soon as a delivery date is filled in. `>` instead of `>=` would wrongly reject same-day deliveries, and adding `delivered_on IS NOT NULL` to the check would make in-transit parcels impossible. The names turn the error into *CHECK constraint failed: delivered_after_shipped*.',
    difficulty: 'medium',
    wrongAnswers: [
      'CREATE TABLE shipments (id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL, weight_grams INTEGER NOT NULL CHECK (weight_grams > 0), shipped_on TEXT NOT NULL, delivered_on TEXT, CHECK (delivered_on >= shipped_on));',
      'CREATE TABLE shipments (id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL, weight_grams INTEGER NOT NULL CONSTRAINT positive_weight CHECK (weight_grams > 0), shipped_on TEXT NOT NULL, delivered_on TEXT, CONSTRAINT delivered_after_shipped CHECK (delivered_on > shipped_on));',
      'CREATE TABLE shipments (id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL, weight_grams INTEGER NOT NULL CONSTRAINT positive_weight CHECK (weight_grams > 0), shipped_on TEXT NOT NULL, delivered_on TEXT, CONSTRAINT delivered_after_shipped CHECK (delivered_on IS NOT NULL AND delivered_on >= shipped_on));',
      'CREATE TABLE shipments (id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL, weight_grams INTEGER NOT NULL CONSTRAINT positive_weight CHECK (weight_grams >= 0), shipped_on TEXT NOT NULL, delivered_on TEXT, CONSTRAINT delivered_after_shipped CHECK (delivered_on >= shipped_on));',
    ],
  },
  {
    id: 'c4-subscription-plans',
    title: 'Subscription plans',
    prompt: `The store sells book-box subscriptions. Create a table \`subscriptions\`:

- \`id\` — INTEGER PRIMARY KEY
- \`customer_id\` — integer, required
- \`plan\` — required; only \`'monthly'\` or \`'yearly'\`
- \`status\` — required; only \`'active'\`, \`'paused'\` or \`'cancelled'\`; **\`'active'\`** when not given

Values are lower case; \`'Active'\` is not a valid status.`,
    dataset: 'empty',
    solution: `CREATE TABLE subscriptions (
  id          INTEGER PRIMARY KEY,
  customer_id INTEGER NOT NULL,
  plan        TEXT NOT NULL CHECK (plan IN ('monthly', 'yearly')),
  status      TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'cancelled'))
);`,
    check: {
      kind: 'state',
      probes: [
        { sql: "INSERT INTO subscriptions (customer_id, plan) VALUES (1, 'monthly')", label: 'a subscription can be created with just a customer and a plan' },
        {
          sql: "INSERT INTO subscriptions (customer_id, plan, status) VALUES (2, 'yearly', 'paused'), (3, 'yearly', 'cancelled')",
          label: "'paused' and 'cancelled' are valid statuses",
        },
        { sql: 'SELECT customer_id, plan, status FROM subscriptions', label: "status defaults to 'active'" },
        { sql: "INSERT INTO subscriptions (customer_id, plan) VALUES (4, 'weekly')", label: "plan must be 'monthly' or 'yearly'" },
        { sql: "INSERT INTO subscriptions (customer_id, plan, status) VALUES (5, 'monthly', 'Active')", label: "status values are case-sensitive: 'Active' is rejected" },
        { sql: 'INSERT INTO subscriptions (customer_id, plan) VALUES (6, NULL)', label: 'plan is required (NOT NULL)' },
        { sql: "INSERT INTO subscriptions (customer_id, plan, status) VALUES (7, 'monthly', NULL)", label: 'status is required (NOT NULL)' },
      ],
    },
    hints: [
      'A fixed list of allowed values is a CHECK with IN. A fallback value is a DEFAULT.',
      'Remember that `NULL IN (...)` is NULL, which a CHECK lets through — so add `NOT NULL` too.',
      "plan TEXT NOT NULL CHECK (plan IN (___)),\nstatus TEXT NOT NULL DEFAULT ___ CHECK (status IN (___))",
    ],
    explanation:
      "`CHECK (col IN (...))` is SQLite's enum. The default must itself pass the check — `DEFAULT 'Active'` would make every insert that omits the status fail. And `NOT NULL` is not optional here: without it, a NULL plan would slip past the `IN` check.",
    difficulty: 'easy',
    wrongAnswers: [
      "CREATE TABLE subscriptions (id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL, plan TEXT CHECK (plan IN ('monthly', 'yearly')), status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'cancelled')));",
      "CREATE TABLE subscriptions (id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL, plan TEXT NOT NULL CHECK (plan IN ('monthly', 'yearly')), status TEXT NOT NULL CHECK (status IN ('active', 'paused', 'cancelled')));",
      "CREATE TABLE subscriptions (id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL, plan TEXT NOT NULL CHECK (plan IN ('monthly', 'yearly')), status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'cancelled')));",
      "CREATE TABLE subscriptions (id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL, plan TEXT NOT NULL CHECK (plan IN ('monthly', 'yearly')), status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('active', 'paused', 'cancelled')));",
    ],
  },

  // ── Lesson 7: Primary Key Constraint ───────────────────────────────────────
  {
    id: 'c4-composite-key',
    title: 'Books with several authors',
    prompt: `Some books have more than one author, so the store needs a linking table \`book_authors\`:

- \`book_id\` — integer, required
- \`author_id\` — integer, required
- \`role\` — text, required, \`'author'\` when not given (others might be \`'translator'\` or \`'illustrator'\`)

The **primary key is the pair** (\`book_id\`, \`author_id\`): the same person can't be listed twice for the same book, but a book can have many people and a person many books.`,
    dataset: 'empty',
    solution: `CREATE TABLE book_authors (
  book_id   INTEGER NOT NULL,
  author_id INTEGER NOT NULL,
  role      TEXT    NOT NULL DEFAULT 'author',
  PRIMARY KEY (book_id, author_id)
);`,
    check: {
      kind: 'state',
      probes: [
        {
          sql: "SELECT name, \"notnull\", pk > 0 AS in_primary_key FROM pragma_table_info('book_authors')",
          label: 'book_id and author_id form the primary key; all three columns are required',
        },
        {
          sql: "INSERT INTO book_authors (book_id, author_id) VALUES (1, 1), (1, 2); INSERT INTO book_authors (book_id, author_id, role) VALUES (2, 1, 'translator')",
          label: 'one book can have several people, and one person several books',
        },
        { sql: 'SELECT book_id, author_id, role FROM book_authors', label: "role defaults to 'author'" },
        { sql: 'INSERT INTO book_authors (book_id, author_id) VALUES (1, 1)', label: 'the same (book_id, author_id) pair cannot appear twice' },
        { sql: 'INSERT INTO book_authors (book_id, author_id) VALUES (NULL, 3)', label: 'book_id is required (NOT NULL)' },
      ],
    },
    hints: [
      'A key made of two columns must be declared after the column list, as a table constraint.',
      'Write `PRIMARY KEY (book_id, author_id)` at the end — and give both columns `NOT NULL`, because SQLite does not add it for you.',
      "CREATE TABLE book_authors (\n  book_id INTEGER NOT NULL,\n  author_id INTEGER NOT NULL,\n  role TEXT NOT NULL DEFAULT ___,\n  PRIMARY KEY (___, ___)\n);",
    ],
    explanation:
      'A composite key makes the *combination* unique while each column alone may repeat. Writing `PRIMARY KEY` after both columns fails (*more than one primary key*), and `UNIQUE` on each column separately would forbid a book from having two authors. Without `NOT NULL`, SQLite would accept `(NULL, 3)` — even twice — because non-integer primary keys allow NULL in ordinary tables.',
    difficulty: 'medium',
    wrongAnswers: [
      "CREATE TABLE book_authors (book_id INTEGER PRIMARY KEY, author_id INTEGER PRIMARY KEY, role TEXT NOT NULL DEFAULT 'author');",
      "CREATE TABLE book_authors (book_id INTEGER NOT NULL UNIQUE, author_id INTEGER NOT NULL UNIQUE, role TEXT NOT NULL DEFAULT 'author');",
      "CREATE TABLE book_authors (book_id INTEGER, author_id INTEGER, role TEXT NOT NULL DEFAULT 'author', PRIMARY KEY (book_id, author_id));",
      "CREATE TABLE book_authors (id INTEGER PRIMARY KEY, book_id INTEGER NOT NULL, author_id INTEGER NOT NULL, role TEXT NOT NULL DEFAULT 'author');",
      'CREATE TABLE book_authors (book_id INTEGER NOT NULL, author_id INTEGER NOT NULL, role TEXT, PRIMARY KEY (book_id, author_id));',
    ],
  },
  {
    id: 'c4-text-key',
    title: 'Currencies by code',
    prompt: `Create a table \`currencies\` that uses the three-letter currency code itself as its primary key (a natural key — short, standard and stable):

- \`code\` — text, the **primary key**, e.g. \`'EUR'\`; must never be missing
- \`name\` — text, required
- \`minor_units\` — integer, required, **2** when not given (cents); some currencies, like the yen, have 0`,
    dataset: 'empty',
    solution: `CREATE TABLE currencies (
  code        TEXT    NOT NULL PRIMARY KEY,
  name        TEXT    NOT NULL,
  minor_units INTEGER NOT NULL DEFAULT 2
);`,
    check: {
      kind: 'state',
      probes: [
        { sql: "SELECT name, \"notnull\", pk FROM pragma_table_info('currencies')", label: 'code is a NOT NULL primary key; name and minor_units are required' },
        {
          sql: "INSERT INTO currencies (code, name) VALUES ('EUR', 'Euro'); INSERT INTO currencies (code, name, minor_units) VALUES ('JPY', 'Japanese yen', 0)",
          label: 'currencies can be added',
        },
        { sql: 'SELECT code, name, minor_units FROM currencies', label: 'minor_units defaults to 2' },
        { sql: "INSERT INTO currencies (code, name) VALUES ('EUR', 'Euro again')", label: 'the same code cannot be added twice' },
        { sql: "INSERT INTO currencies (code, name) VALUES (NULL, 'Mystery money')", label: 'code can never be NULL' },
      ],
    },
    hints: [
      'A TEXT column can be the primary key. But remember the SQLite quirk about NULLs in primary keys.',
      'Only `INTEGER PRIMARY KEY` columns are automatically NOT NULL. For a TEXT key, write `NOT NULL` yourself.',
      'CREATE TABLE currencies (\n  code TEXT ___ PRIMARY KEY,\n  name TEXT NOT NULL,\n  minor_units INTEGER NOT NULL DEFAULT ___\n);',
    ],
    explanation:
      "In an ordinary SQLite table, `code TEXT PRIMARY KEY` accepts NULL — as many times as you like, since NULLs never count as duplicates. That is a historical quirk; PostgreSQL and friends would refuse. `NOT NULL` closes the hole. (A `STRICT` or `WITHOUT ROWID` table would also enforce it.) Using a surrogate `id` with `code UNIQUE` is a fine design in general, but here the task asked for the code itself to be the key.",
    difficulty: 'medium',
    wrongAnswers: [
      'CREATE TABLE currencies (code TEXT PRIMARY KEY, name TEXT NOT NULL, minor_units INTEGER NOT NULL DEFAULT 2);',
      'CREATE TABLE currencies (code TEXT NOT NULL UNIQUE, name TEXT NOT NULL, minor_units INTEGER NOT NULL DEFAULT 2);',
      'CREATE TABLE currencies (id INTEGER PRIMARY KEY, code TEXT NOT NULL, name TEXT NOT NULL, minor_units INTEGER NOT NULL DEFAULT 2);',
      'CREATE TABLE currencies (code TEXT NOT NULL PRIMARY KEY, name TEXT NOT NULL, minor_units INTEGER DEFAULT 2);',
    ],
  },

  // ── Lesson 8: Modifying Tables ─────────────────────────────────────────────
  {
    id: 'c4-add-and-rename',
    title: 'Reviews, version 2',
    prompt: `Two changes to the \`reviews\` table, keeping all existing data:

1. Rename the column \`comment\` to \`body\`.
2. Add a column \`helpful_votes\`: an integer, required, starting at **0** for every existing and new review.`,
    dataset: 'bookstore',
    solution: `ALTER TABLE reviews RENAME COLUMN comment TO body;
ALTER TABLE reviews ADD COLUMN helpful_votes INTEGER NOT NULL DEFAULT 0;`,
    check: {
      kind: 'state',
      probes: [
        {
          sql: 'SELECT id, book_id, customer_id, rating, body, created_at, helpful_votes FROM reviews ORDER BY id',
          label: 'every review keeps its text under the new name body, with helpful_votes = 0',
        },
        { sql: "SELECT count(*) FROM pragma_table_info('reviews') WHERE name = 'comment'", label: 'the old column name comment is gone' },
        { sql: "INSERT INTO reviews (book_id, customer_id, rating, created_at) VALUES (1, 1, 5, '2025-01-10')", label: 'a new review can be added without helpful_votes' },
        { sql: "SELECT helpful_votes FROM reviews WHERE created_at = '2025-01-10'", label: 'new reviews start with helpful_votes = 0' },
        {
          sql: "INSERT INTO reviews (book_id, customer_id, rating, created_at, helpful_votes) VALUES (1, 1, 5, '2025-01-11', NULL)",
          label: 'helpful_votes is required (NOT NULL)',
        },
      ],
    },
    hints: [
      'Two ALTER TABLE statements: one RENAME COLUMN, one ADD COLUMN.',
      'An added NOT NULL column needs a non-NULL DEFAULT, otherwise SQLite refuses it (existing rows would break the rule).',
      'ALTER TABLE reviews RENAME COLUMN ___ TO ___;\nALTER TABLE reviews ADD COLUMN helpful_votes INTEGER NOT NULL DEFAULT ___;',
    ],
    explanation:
      '`RENAME COLUMN` keeps the data and updates any schema object that mentions the column. Dropping `comment` and adding a new `body` column would have thrown away every review text. `ADD COLUMN ... NOT NULL` without a default is rejected outright, and without `NOT NULL` a later insert could set `helpful_votes` to NULL, which breaks any `helpful_votes + 1` logic.',
    difficulty: 'easy',
    wrongAnswers: [
      'ALTER TABLE reviews DROP COLUMN comment;\nALTER TABLE reviews ADD COLUMN body TEXT;\nALTER TABLE reviews ADD COLUMN helpful_votes INTEGER NOT NULL DEFAULT 0;',
      'ALTER TABLE reviews RENAME COLUMN comment TO body;\nALTER TABLE reviews ADD COLUMN helpful_votes INTEGER DEFAULT 0;',
      'ALTER TABLE reviews RENAME COLUMN comment TO body;\nALTER TABLE reviews ADD COLUMN helpful_votes INTEGER NOT NULL;',
      'ALTER TABLE reviews ALTER COLUMN comment RENAME TO body;\nALTER TABLE reviews ADD COLUMN helpful_votes INTEGER NOT NULL DEFAULT 0;',
    ],
  },
  {
    id: 'c4-rebuild-table',
    title: 'Tighten up memberships',
    prompt: `The old \`memberships\` table was created without any rules:

\`\`\`sql
CREATE TABLE memberships (id INTEGER PRIMARY KEY, customer_id INTEGER, tier TEXT, joined_on TEXT);
\`\`\`

Rebuild it so that:

- \`customer_id\`, \`tier\` and \`joined_on\` are all required (NOT NULL), and
- \`tier\` can only be \`'basic'\`, \`'plus'\` or \`'premium'\`.

Keep every existing row **with its current id** (row 3 was deleted long ago — ids must not shift). When you are done, the table must be called \`memberships\` and **no other table** may be left over.`,
    dataset: 'empty',
    setup: `CREATE TABLE memberships (
  id          INTEGER PRIMARY KEY,
  customer_id INTEGER,
  tier        TEXT,
  joined_on   TEXT
);
INSERT INTO memberships (id, customer_id, tier, joined_on) VALUES
  (1, 12, 'plus', '2024-02-01'),
  (2, 7, 'basic', '2024-03-15'),
  (4, 30, 'premium', '2024-05-20'),
  (5, 18, 'basic', '2024-06-02');`,
    solution: `BEGIN;

CREATE TABLE memberships_new (
  id          INTEGER PRIMARY KEY,
  customer_id INTEGER NOT NULL,
  tier        TEXT    NOT NULL CHECK (tier IN ('basic', 'plus', 'premium')),
  joined_on   TEXT    NOT NULL
);

INSERT INTO memberships_new (id, customer_id, tier, joined_on)
SELECT id, customer_id, tier, joined_on FROM memberships;

DROP TABLE memberships;
ALTER TABLE memberships_new RENAME TO memberships;

COMMIT;`,
    check: {
      kind: 'state',
      probes: [
        { sql: "SELECT name FROM sqlite_schema WHERE type = 'table'", label: 'only the memberships table remains' },
        { sql: 'SELECT * FROM memberships ORDER BY id', label: 'all four rows survived with their original ids (1, 2, 4, 5)' },
        { sql: "SELECT name, \"notnull\", pk FROM pragma_table_info('memberships')", label: 'id is the primary key; customer_id, tier and joined_on are NOT NULL' },
        { sql: "INSERT INTO memberships (customer_id, tier, joined_on) VALUES (40, 'plus', '2024-07-01')", label: 'a valid membership can be added' },
        { sql: 'SELECT id FROM memberships WHERE customer_id = 40', label: 'new rows still get generated ids (6)' },
        { sql: "INSERT INTO memberships (customer_id, tier, joined_on) VALUES (41, 'gold', '2024-07-02')", label: "tier must be 'basic', 'plus' or 'premium'" },
        { sql: "INSERT INTO memberships (customer_id, tier, joined_on) VALUES (42, NULL, '2024-07-02')", label: 'tier is required (NOT NULL)' },
        { sql: "INSERT INTO memberships (customer_id, tier, joined_on) VALUES (NULL, 'basic', '2024-07-02')", label: 'customer_id is required (NOT NULL)' },
      ],
    },
    hints: [
      "SQLite's ALTER TABLE can't add constraints to existing columns. Use the rebuild pattern: new table, copy, drop, rename.",
      'Create `memberships_new` with the rules, copy with `INSERT INTO memberships_new (id, ...) SELECT id, ... FROM memberships` (include the id!), then `DROP TABLE memberships` and rename.',
      "BEGIN;\nCREATE TABLE memberships_new (id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL, tier TEXT NOT NULL CHECK (___), joined_on TEXT NOT NULL);\nINSERT INTO memberships_new (id, customer_id, tier, joined_on) SELECT ___ FROM memberships;\nDROP TABLE ___;\nALTER TABLE memberships_new RENAME TO ___;\nCOMMIT;",
    ],
    explanation:
      'This is the standard way to make any change `ALTER TABLE` cannot. Copying the `id` column explicitly is what keeps ids 4 and 5 from turning into 3 and 4 — which would silently re-point every foreign key elsewhere in a real database. The `INSERT ... SELECT` also validates the old data: if a row had an unknown tier, the copy would fail and you could `ROLLBACK` with the old table intact. Renaming the old table aside instead of dropping it leaves clutter that confuses the next person.',
    difficulty: 'hard',
    wrongAnswers: [
      "ALTER TABLE memberships ADD CONSTRAINT tier_check CHECK (tier IN ('basic', 'plus', 'premium'));",
      "BEGIN;\nCREATE TABLE memberships_new (id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL, tier TEXT NOT NULL CHECK (tier IN ('basic', 'plus', 'premium')), joined_on TEXT NOT NULL);\nINSERT INTO memberships_new (customer_id, tier, joined_on) SELECT customer_id, tier, joined_on FROM memberships;\nDROP TABLE memberships;\nALTER TABLE memberships_new RENAME TO memberships;\nCOMMIT;",
      "BEGIN;\nALTER TABLE memberships RENAME TO memberships_old;\nCREATE TABLE memberships (id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL, tier TEXT NOT NULL CHECK (tier IN ('basic', 'plus', 'premium')), joined_on TEXT NOT NULL);\nINSERT INTO memberships (id, customer_id, tier, joined_on) SELECT id, customer_id, tier, joined_on FROM memberships_old;\nCOMMIT;",
      "BEGIN;\nCREATE TABLE memberships_new (id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL, tier TEXT CHECK (tier IN ('basic', 'plus', 'premium')), joined_on TEXT NOT NULL);\nINSERT INTO memberships_new (id, customer_id, tier, joined_on) SELECT id, customer_id, tier, joined_on FROM memberships;\nDROP TABLE memberships;\nALTER TABLE memberships_new RENAME TO memberships;\nCOMMIT;",
    ],
  },

  // ── Lesson 9: Dropping and Truncating ──────────────────────────────────────
  {
    id: 'c4-empty-reviews',
    title: 'Start the reviews over',
    prompt: 'The review system is being relaunched. Remove **every row** from `reviews`, but keep the table itself — with its columns and constraints — so new reviews can be written right away.',
    dataset: 'bookstore',
    solution: 'DELETE FROM reviews;',
    check: {
      kind: 'state',
      probes: [
        { sql: 'SELECT count(*) FROM reviews', label: 'reviews is empty' },
        { sql: "SELECT name FROM pragma_table_info('reviews')", label: 'the reviews table still exists with all its columns' },
        { sql: "INSERT INTO reviews (book_id, customer_id, rating, created_at) VALUES (1, 1, 5, '2025-01-10')", label: 'new reviews can be added' },
        { sql: "INSERT INTO reviews (book_id, customer_id, rating, created_at) VALUES (1, 1, 6, '2025-01-10')", label: 'the table kept its rules (rating must be 1 to 5)' },
      ],
    },
    hints: [
      'You want to remove rows, not the table. Which statement removes rows?',
      'A DELETE without a WHERE clause removes every row. SQLite has no TRUNCATE.',
      'DELETE FROM ___;',
    ],
    explanation:
      '`DELETE FROM reviews;` empties the table and SQLite uses its truncate optimisation to do it quickly. `DROP TABLE` would remove the table entirely, `TRUNCATE TABLE` is a syntax error in SQLite, and dropping and re-creating the table by hand risks losing constraints such as the rating CHECK. Because no other table references `reviews`, no foreign key gets in the way.',
    difficulty: 'easy',
    wrongAnswers: [
      'DROP TABLE reviews;',
      'TRUNCATE TABLE reviews;',
      'DELETE FROM reviews WHERE rating < 3;',
      'DROP TABLE reviews;\nCREATE TABLE reviews (id INTEGER PRIMARY KEY, book_id INTEGER, customer_id INTEGER, rating INTEGER, comment TEXT, created_at TEXT);',
    ],
  },
];
