import type { Exercise } from '../../types';

const BOOKSTORE_TABLES = 'the original bookstore tables are untouched';

export const challenges: Exercise[] = [
  {
    id: 'c4-simple-table-creation',
    title: 'Simple Table Creation',
    prompt: `The store is starting to buy directly from suppliers. Create a table \`suppliers\`:

| column | meaning | rules |
|---|---|---|
| \`id\` | identifier | INTEGER PRIMARY KEY, generated automatically |
| \`name\` | company name | required |
| \`contact_email\` | where to send orders | optional |
| \`country\` | | required |
| \`lead_time_days\` | days from ordering to delivery | required; **7** when not given |

Then add two suppliers, in this order:

1. **Inkwell Distribution** — UK, \`orders@inkwell.example\`, lead time 5 days
2. **Paper Route Ltd** — Ireland, no email, standard lead time (let the default apply)`,
    dataset: 'empty',
    solution: `CREATE TABLE suppliers (
  id             INTEGER PRIMARY KEY,
  name           TEXT    NOT NULL,
  contact_email  TEXT,
  country        TEXT    NOT NULL,
  lead_time_days INTEGER NOT NULL DEFAULT 7
);

INSERT INTO suppliers (name, contact_email, country, lead_time_days)
VALUES ('Inkwell Distribution', 'orders@inkwell.example', 'UK', 5);

INSERT INTO suppliers (name, country)
VALUES ('Paper Route Ltd', 'Ireland');`,
    check: {
      kind: 'state',
      probes: [
        { sql: "SELECT name, \"notnull\", pk FROM pragma_table_info('suppliers')", label: 'suppliers has the five columns, with name, country and lead_time_days required' },
        { sql: 'SELECT id, name, contact_email, country, lead_time_days FROM suppliers', label: 'the two suppliers are stored with ids 1 and 2' },
        { sql: "INSERT INTO suppliers (name, country) VALUES ('Probe Paper Co', 'USA')", label: 'a supplier can be added with just a name and a country' },
        { sql: "SELECT lead_time_days FROM suppliers WHERE name = 'Probe Paper Co'", label: 'lead_time_days defaults to 7' },
        { sql: "INSERT INTO suppliers (country) VALUES ('USA')", label: 'name is required (NOT NULL)' },
        { sql: "INSERT INTO suppliers (name) VALUES ('Nowhere Books')", label: 'country is required (NOT NULL)' },
        { sql: "INSERT INTO suppliers (name, country, lead_time_days) VALUES ('Vague Ltd', 'UK', NULL)", label: 'lead_time_days cannot be NULL' },
      ],
    },
    hints: [
      'Two steps: CREATE TABLE with the rules from the table, then INSERT the two suppliers.',
      'Required columns get `NOT NULL`; the 7-day fallback is `DEFAULT 7`. For Paper Route, leave `contact_email` and `lead_time_days` out of the column list.',
      "CREATE TABLE suppliers (id INTEGER PRIMARY KEY, name TEXT NOT NULL, contact_email TEXT, country TEXT NOT NULL, lead_time_days INTEGER NOT NULL DEFAULT ___);\nINSERT INTO suppliers (name, contact_email, country, lead_time_days) VALUES (___);\nINSERT INTO suppliers (name, country) VALUES ('Paper Route Ltd', 'Ireland');",
    ],
    explanation:
      "Letting the default supply Paper Route's lead time — instead of typing 7 — means the business rule lives in one place: if the standard lead time changes, you change the table, not every script that inserts suppliers. `NOT NULL` together with the `DEFAULT` means the column is always filled, either by the caller or by the database. And `INTEGER PRIMARY KEY` (not `INT PRIMARY KEY`) is what makes ids 1 and 2 appear by themselves.",
    difficulty: 'easy',
    wrongAnswers: [
      "CREATE TABLE suppliers (id INTEGER PRIMARY KEY, name TEXT NOT NULL, contact_email TEXT, country TEXT, lead_time_days INTEGER NOT NULL DEFAULT 7);\nINSERT INTO suppliers (name, contact_email, country, lead_time_days) VALUES ('Inkwell Distribution', 'orders@inkwell.example', 'UK', 5);\nINSERT INTO suppliers (name, country) VALUES ('Paper Route Ltd', 'Ireland');",
      "CREATE TABLE suppliers (id INTEGER PRIMARY KEY, name TEXT NOT NULL, contact_email TEXT, country TEXT NOT NULL, lead_time_days INTEGER NOT NULL);\nINSERT INTO suppliers (name, contact_email, country, lead_time_days) VALUES ('Inkwell Distribution', 'orders@inkwell.example', 'UK', 5);\nINSERT INTO suppliers (name, country, lead_time_days) VALUES ('Paper Route Ltd', 'Ireland', 7);",
      "CREATE TABLE suppliers (id INT PRIMARY KEY, name TEXT NOT NULL, contact_email TEXT, country TEXT NOT NULL, lead_time_days INTEGER NOT NULL DEFAULT 7);\nINSERT INTO suppliers (name, contact_email, country, lead_time_days) VALUES ('Inkwell Distribution', 'orders@inkwell.example', 'UK', 5);\nINSERT INTO suppliers (name, country) VALUES ('Paper Route Ltd', 'Ireland');",
      "CREATE TABLE suppliers (id INTEGER PRIMARY KEY, name TEXT NOT NULL, contact_email TEXT, country TEXT NOT NULL, lead_time_days INTEGER DEFAULT 7);\nINSERT INTO suppliers (name, contact_email, country, lead_time_days) VALUES ('Inkwell Distribution', 'orders@inkwell.example', 'UK', 5);\nINSERT INTO suppliers (name, country) VALUES ('Paper Route Ltd', 'Ireland');",
    ],
  },
  {
    id: 'c4-data-types-challenge',
    title: 'Data Types Challenge',
    prompt: `The store is launching gift cards. Create a table \`gift_cards\` that stores every value with the right type **and refuses values of the wrong type** — a balance of \`'lots'\` or \`12.5\` cents must be an error, not a stored value. All columns except \`id\` are required.

| column | holds |
|---|---|
| \`id\` | generated integer id (primary key) |
| \`code\` | the code printed on the card, such as \`'000731'\` or \`'GC-77'\` — must come back exactly as written, leading zeros included, even if a program sends it as a number |
| \`balance_cents\` | the balance as a whole number of cents |
| \`issued_on\` | an ISO date such as \`'2025-01-06'\` |
| \`is_active\` | 1 or 0 |

Choose the column types yourself.`,
    dataset: 'empty',
    solution: `CREATE TABLE gift_cards (
  id            INTEGER PRIMARY KEY,
  code          TEXT    NOT NULL,
  balance_cents INTEGER NOT NULL,
  issued_on     TEXT    NOT NULL,
  is_active     INTEGER NOT NULL
) STRICT;`,
    check: {
      kind: 'state',
      probes: [
        {
          sql: "INSERT INTO gift_cards (code, balance_cents, issued_on, is_active) VALUES ('000731', 2500, '2025-01-06', 1)",
          label: 'a normal gift card can be stored',
        },
        {
          sql: "INSERT INTO gift_cards (code, balance_cents, issued_on, is_active) VALUES (4410, '1500', '2025-01-07', 0)",
          label: "values that convert exactly (code 4410, balance '1500') are accepted",
        },
        {
          sql: 'SELECT id, code, typeof(code), balance_cents, typeof(balance_cents), issued_on, typeof(issued_on), is_active, typeof(is_active) FROM gift_cards',
          label: 'codes are stored as text (leading zeros kept), balances and flags as integers, dates as text',
        },
        { sql: "INSERT INTO gift_cards (code, balance_cents, issued_on, is_active) VALUES ('GC-77', 'lots', '2025-01-08', 1)", label: "a balance of 'lots' is rejected" },
        { sql: "INSERT INTO gift_cards (code, balance_cents, issued_on, is_active) VALUES ('GC-78', 12.5, '2025-01-08', 1)", label: 'a fractional balance (12.5 cents) is rejected' },
        { sql: "INSERT INTO gift_cards (code, balance_cents, issued_on, is_active) VALUES ('GC-79', 1000, '2025-01-08', 'yes')", label: "is_active = 'yes' is rejected" },
        { sql: "INSERT INTO gift_cards (code, balance_cents, issued_on, is_active) VALUES (NULL, 1000, '2025-01-08', 1)", label: 'code is required (NOT NULL)' },
      ],
    },
    hints: [
      'Two decisions: the right type for each column, and how to make SQLite *enforce* types rather than just prefer them.',
      'Codes with leading zeros are text; cents and 0/1 flags are integers; ISO dates are text. A `STRICT` table rejects values that cannot be converted losslessly.',
      'CREATE TABLE gift_cards (\n  id INTEGER PRIMARY KEY,\n  code ___ NOT NULL,\n  balance_cents ___ NOT NULL,\n  issued_on ___ NOT NULL,\n  is_active ___ NOT NULL\n) ___;',
    ],
    explanation: `\`STRICT\` turns the declared types into rules: \`'lots'\`, \`12.5\` and \`'yes'\` are refused with *cannot store ... value in INTEGER column*, while values that convert exactly — the number 4410 into a TEXT code, the text \`'1500'\` into an INTEGER balance — are converted and stored.

Each type choice matters too. \`code INTEGER\` would turn \`'000731'\` into 731, and a customer could never redeem their card. \`balance_cents REAL\` would accept 12.5 and store floating-point money. \`ANY\` switches the checking off. Without \`STRICT\`, an ordinary table with the same types would store \`'lots'\` as text in the balance column and only fail much later, in some report.`,
    difficulty: 'medium',
    wrongAnswers: [
      'CREATE TABLE gift_cards (id INTEGER PRIMARY KEY, code TEXT NOT NULL, balance_cents INTEGER NOT NULL, issued_on TEXT NOT NULL, is_active INTEGER NOT NULL);',
      'CREATE TABLE gift_cards (id INTEGER PRIMARY KEY, code INTEGER NOT NULL, balance_cents INTEGER NOT NULL, issued_on TEXT NOT NULL, is_active INTEGER NOT NULL) STRICT;',
      'CREATE TABLE gift_cards (id INTEGER PRIMARY KEY, code TEXT NOT NULL, balance_cents REAL NOT NULL, issued_on TEXT NOT NULL, is_active INTEGER NOT NULL) STRICT;',
      'CREATE TABLE gift_cards (id INTEGER PRIMARY KEY, code TEXT NOT NULL, balance_cents ANY NOT NULL, issued_on TEXT NOT NULL, is_active INTEGER NOT NULL) STRICT;',
      'CREATE TABLE gift_cards (id INTEGER PRIMARY KEY, code TEXT NOT NULL, balance_cents INTEGER NOT NULL, issued_on TEXT NOT NULL, is_active TEXT NOT NULL) STRICT;',
    ],
  },
  {
    id: 'c4-constraints-challenge',
    title: 'Constraints Challenge',
    prompt: `Marketing will create discount coupons through an admin screen, and you don't trust the admin screen. Create a table \`coupons\` that enforces every rule itself:

| column | rules |
|---|---|
| \`id\` | INTEGER PRIMARY KEY |
| \`code\` | required; unique; 4 to 12 characters; **upper case only** (the stored code equals \`upper(code)\`) |
| \`discount_pct\` | required; a whole percentage from **5 to 50**, inclusive |
| \`max_uses\` | required; at least 1; **1** when not given |
| \`times_used\` | required; never negative; **0** when not given; can never exceed \`max_uses\` |
| \`expires_on\` | optional |

The last \`times_used\` rule must hold for updates too: a coupon with \`max_uses = 1\` can be used once, never twice.`,
    dataset: 'empty',
    solution: `CREATE TABLE coupons (
  id           INTEGER PRIMARY KEY,
  code         TEXT    NOT NULL UNIQUE
               CHECK (length(code) BETWEEN 4 AND 12 AND code = upper(code)),
  discount_pct INTEGER NOT NULL CHECK (discount_pct BETWEEN 5 AND 50),
  max_uses     INTEGER NOT NULL DEFAULT 1 CHECK (max_uses >= 1),
  times_used   INTEGER NOT NULL DEFAULT 0 CHECK (times_used >= 0),
  expires_on   TEXT,
  CONSTRAINT not_overused CHECK (times_used <= max_uses)
);`,
    check: {
      kind: 'state',
      probes: [
        { sql: "INSERT INTO coupons (code, discount_pct) VALUES ('SPRING25', 25)", label: 'a coupon with just a code and a discount can be created' },
        {
          sql: "INSERT INTO coupons (code, discount_pct, max_uses, times_used, expires_on) VALUES ('WELCOME5', 5, 100, 100, '2025-12-31'), ('VIP50', 50, 3, 0, NULL)",
          label: 'boundary values are accepted (5% and 50%, fully used coupon, 5-character code)',
        },
        { sql: 'SELECT code, discount_pct, max_uses, times_used, expires_on FROM coupons', label: 'max_uses defaults to 1 and times_used to 0' },
        { sql: "UPDATE coupons SET times_used = times_used + 1 WHERE code = 'SPRING25'", label: 'a single-use coupon can be used once' },
        { sql: "UPDATE coupons SET times_used = times_used + 1 WHERE code = 'SPRING25'", label: 'times_used can never exceed max_uses (checked on UPDATE too)' },
        { sql: "INSERT INTO coupons (code, discount_pct) VALUES ('SPRING25', 10)", label: 'codes are unique' },
        { sql: "INSERT INTO coupons (code, discount_pct) VALUES ('spring10', 10)", label: 'codes must be upper case' },
        { sql: "INSERT INTO coupons (code, discount_pct) VALUES ('ABC', 10)", label: 'codes have at least 4 characters' },
        { sql: "INSERT INTO coupons (code, discount_pct) VALUES ('THIRTEENCHARS', 10)", label: 'codes have at most 12 characters' },
        { sql: "INSERT INTO coupons (code, discount_pct) VALUES ('TOOLOW', 4)", label: 'discount_pct is at least 5' },
        { sql: "INSERT INTO coupons (code, discount_pct) VALUES ('TOOHIGH', 51)", label: 'discount_pct is at most 50' },
        { sql: "INSERT INTO coupons (code, discount_pct) VALUES ('NODISCOUNT', NULL)", label: 'discount_pct is required (NOT NULL)' },
        { sql: "INSERT INTO coupons (code, discount_pct, max_uses) VALUES ('NOUSES', 10, 0)", label: 'max_uses is at least 1' },
        { sql: "INSERT INTO coupons (code, discount_pct, times_used) VALUES ('OVERUSED', 10, 2)", label: 'times_used cannot exceed max_uses on insert' },
        { sql: "INSERT INTO coupons (code, discount_pct, max_uses, times_used) VALUES ('NEGATIVE', 10, 5, -1)", label: 'times_used is never negative' },
        { sql: 'INSERT INTO coupons (code, discount_pct) VALUES (NULL, 10)', label: 'code is required (NOT NULL)' },
      ],
    },
    hints: [
      'Go row by row through the rules: which need NOT NULL, which need UNIQUE, which need DEFAULT, and which need a CHECK? One rule compares two columns.',
      'Combine conditions in one CHECK with AND, e.g. `length(code) BETWEEN 4 AND 12 AND code = upper(code)`. The rule involving both `times_used` and `max_uses` belongs at the end as a table-level CHECK.',
      "code TEXT NOT NULL UNIQUE CHECK (length(code) BETWEEN ___ AND code = upper(code)),\ndiscount_pct INTEGER NOT NULL CHECK (___),\nmax_uses INTEGER NOT NULL DEFAULT ___ CHECK (___),\ntimes_used INTEGER NOT NULL DEFAULT ___ CHECK (___),\nexpires_on TEXT,\nCHECK (___ <= ___)",
    ],
    explanation: `Every rule in the table maps to exactly one constraint, and each constraint has a job the others can't do: \`NOT NULL\` closes the NULL loophole that every CHECK has, \`UNIQUE\` looks across rows (a CHECK only sees one row), \`DEFAULT\` supplies values, and the table-level CHECK relates two columns. Because CHECK constraints run on UPDATE too, the second "use" of a single-use coupon fails no matter which piece of code tries it.

Common slips: \`BETWEEN 5 AND 50\` is inclusive, while \`> 5 AND < 50\` would reject the valid 5% and 50% coupons; and without \`code = upper(code)\`, \`'spring10'\` and \`'SPRING10'\` could both exist, since UNIQUE compares text case-sensitively. Naming the cross-column rule (\`not_overused\`) makes its error message self-explanatory.`,
    difficulty: 'hard',
    wrongAnswers: [
      "CREATE TABLE coupons (id INTEGER PRIMARY KEY, code TEXT NOT NULL CHECK (length(code) BETWEEN 4 AND 12 AND code = upper(code)), discount_pct INTEGER NOT NULL CHECK (discount_pct BETWEEN 5 AND 50), max_uses INTEGER NOT NULL DEFAULT 1 CHECK (max_uses >= 1), times_used INTEGER NOT NULL DEFAULT 0 CHECK (times_used >= 0), expires_on TEXT, CHECK (times_used <= max_uses));",
      "CREATE TABLE coupons (id INTEGER PRIMARY KEY, code TEXT NOT NULL UNIQUE CHECK (length(code) BETWEEN 4 AND 12 AND code = upper(code)), discount_pct INTEGER NOT NULL CHECK (discount_pct BETWEEN 5 AND 50), max_uses INTEGER NOT NULL DEFAULT 1 CHECK (max_uses >= 1), times_used INTEGER NOT NULL DEFAULT 0 CHECK (times_used >= 0), expires_on TEXT);",
      "CREATE TABLE coupons (id INTEGER PRIMARY KEY, code TEXT NOT NULL UNIQUE CHECK (length(code) BETWEEN 4 AND 12 AND code = upper(code)), discount_pct INTEGER NOT NULL CHECK (discount_pct > 5 AND discount_pct < 50), max_uses INTEGER NOT NULL DEFAULT 1 CHECK (max_uses >= 1), times_used INTEGER NOT NULL DEFAULT 0 CHECK (times_used >= 0), expires_on TEXT, CHECK (times_used <= max_uses));",
      "CREATE TABLE coupons (id INTEGER PRIMARY KEY, code TEXT NOT NULL UNIQUE CHECK (length(code) BETWEEN 4 AND 12 AND code = upper(code)), discount_pct INTEGER NOT NULL CHECK (discount_pct BETWEEN 5 AND 50), max_uses INTEGER NOT NULL CHECK (max_uses >= 1), times_used INTEGER NOT NULL DEFAULT 0 CHECK (times_used >= 0), expires_on TEXT, CHECK (times_used <= max_uses));",
      "CREATE TABLE coupons (id INTEGER PRIMARY KEY, code TEXT NOT NULL UNIQUE CHECK (length(code) BETWEEN 4 AND 12), discount_pct INTEGER NOT NULL CHECK (discount_pct BETWEEN 5 AND 50), max_uses INTEGER NOT NULL DEFAULT 1 CHECK (max_uses >= 1), times_used INTEGER NOT NULL DEFAULT 0 CHECK (times_used >= 0), expires_on TEXT, CHECK (times_used <= max_uses));",
      "CREATE TABLE coupons (id INTEGER PRIMARY KEY, code TEXT NOT NULL UNIQUE CHECK (length(code) BETWEEN 4 AND 12 AND code = upper(code)), discount_pct INTEGER CHECK (discount_pct BETWEEN 5 AND 50), max_uses INTEGER NOT NULL DEFAULT 1 CHECK (max_uses >= 1), times_used INTEGER NOT NULL DEFAULT 0 CHECK (times_used >= 0), expires_on TEXT, CHECK (times_used <= max_uses));",
    ],
  },
  {
    id: 'c4-temporal-validation',
    title: 'Temporal Validation',
    prompt: `Authors visit the shops for book signings, some lasting several days. Create a table \`book_signings\` that only ever contains sensible dates:

| column | rules |
|---|---|
| \`id\` | INTEGER PRIMARY KEY |
| \`author_name\` | text, required |
| \`starts_on\` | required; must be a **real calendar date** written exactly as \`'YYYY-MM-DD'\` |
| \`ends_on\` | required; same format; **not before** \`starts_on\` (one-day signings are allowed) |

So \`'2025-02-29'\` (2025 is not a leap year), \`'2025-3-1'\`, \`'03/01/2025'\`, \`'2025-03-01 10:00'\` and \`'soon'\` must all be rejected, while \`'2024-02-29'\` is fine.`,
    dataset: 'empty',
    solution: `CREATE TABLE book_signings (
  id          INTEGER PRIMARY KEY,
  author_name TEXT NOT NULL,
  starts_on   TEXT NOT NULL CHECK (date(starts_on) IS starts_on),
  ends_on     TEXT NOT NULL CHECK (date(ends_on) IS ends_on),
  CONSTRAINT ends_after_start CHECK (ends_on >= starts_on)
);`,
    check: {
      kind: 'state',
      probes: [
        {
          sql: "INSERT INTO book_signings (author_name, starts_on, ends_on) VALUES ('Grace Holloway', '2025-03-01', '2025-03-01'), ('Priya Raman', '2024-02-28', '2024-02-29'), ('Kenji Watanabe', '2025-12-30', '2026-01-02')",
          label: 'valid signings are accepted: one-day, across a leap day, and across New Year',
        },
        { sql: 'SELECT author_name, starts_on, ends_on FROM book_signings', label: 'the valid signings are stored' },
        { sql: "INSERT INTO book_signings (author_name, starts_on, ends_on) VALUES ('A', '2025-02-29', '2025-03-02')", label: "'2025-02-29' is not a real date" },
        { sql: "INSERT INTO book_signings (author_name, starts_on, ends_on) VALUES ('B', '2025-04-01', '2025-04-31')", label: "'2025-04-31' is not a real date" },
        { sql: "INSERT INTO book_signings (author_name, starts_on, ends_on) VALUES ('C', '2025-3-1', '2025-03-02')", label: "dates must be zero-padded ('2025-3-1' is rejected)" },
        { sql: "INSERT INTO book_signings (author_name, starts_on, ends_on) VALUES ('D', '03/01/2025', '2025-03-02')", label: "'03/01/2025' is rejected" },
        { sql: "INSERT INTO book_signings (author_name, starts_on, ends_on) VALUES ('E', 'soon', '2025-03-02')", label: "'soon' is rejected" },
        { sql: "INSERT INTO book_signings (author_name, starts_on, ends_on) VALUES ('F', '2025-03-01 10:00', '2025-03-02')", label: 'a date with a time is rejected' },
        { sql: "INSERT INTO book_signings (author_name, starts_on, ends_on) VALUES ('G', '2025-03-05', '2025-03-04')", label: 'ends_on cannot be before starts_on' },
        { sql: "INSERT INTO book_signings (author_name, starts_on, ends_on) VALUES ('H', '2025-03-05', NULL)", label: 'ends_on is required (NOT NULL)' },
      ],
    },
    hints: [
      '`date(x)` returns a valid ISO date unchanged, normalises impossible dates to a different value, and returns NULL for anything it cannot read.',
      'So "x is a valid ISO date" is `date(x) IS x` — `IS`, not `=`, because `NULL = x` is NULL and a NULL CHECK passes. Add `NOT NULL` and a table-level check comparing the two columns.',
      'starts_on TEXT NOT NULL CHECK (date(starts_on) IS starts_on),\nends_on TEXT NOT NULL CHECK (___),\nCHECK (ends_on ___ starts_on)',
    ],
    explanation: `\`date('2025-02-29')\` returns \`'2025-03-01'\`, which differs from the input, so the check fails; \`date('03/01/2025')\` and \`date('soon')\` return NULL. With \`IS\`, comparing NULL to the text is *false*, so those are rejected too. With \`=\`, the comparison would be NULL — and a CHECK that evaluates to NULL passes, letting \`'soon'\` in.

Because the values are zero-padded ISO text, \`ends_on >= starts_on\` is an ordinary text comparison that matches calendar order, including across years. Checking only \`length(x) = 10\` looks tempting but accepts \`'2025-02-30'\` and \`'03/01/2025'\`. In PostgreSQL or SQL Server you would simply declare the columns as \`DATE\`; in SQLite, these CHECKs give you the same guarantee.`,
    difficulty: 'medium',
    wrongAnswers: [
      'CREATE TABLE book_signings (id INTEGER PRIMARY KEY, author_name TEXT NOT NULL, starts_on TEXT NOT NULL CHECK (date(starts_on) = starts_on), ends_on TEXT NOT NULL CHECK (date(ends_on) = ends_on), CHECK (ends_on >= starts_on));',
      'CREATE TABLE book_signings (id INTEGER PRIMARY KEY, author_name TEXT NOT NULL, starts_on TEXT NOT NULL CHECK (length(starts_on) = 10), ends_on TEXT NOT NULL CHECK (length(ends_on) = 10), CHECK (ends_on >= starts_on));',
      'CREATE TABLE book_signings (id INTEGER PRIMARY KEY, author_name TEXT NOT NULL, starts_on TEXT NOT NULL CHECK (date(starts_on) IS starts_on), ends_on TEXT NOT NULL CHECK (date(ends_on) IS ends_on));',
      'CREATE TABLE book_signings (id INTEGER PRIMARY KEY, author_name TEXT NOT NULL, starts_on TEXT NOT NULL CHECK (date(starts_on) IS starts_on), ends_on TEXT NOT NULL CHECK (date(ends_on) IS ends_on), CHECK (ends_on > starts_on));',
      'CREATE TABLE book_signings (id INTEGER PRIMARY KEY, author_name TEXT NOT NULL, starts_on TEXT CHECK (date(starts_on) IS starts_on), ends_on TEXT CHECK (date(ends_on) IS ends_on), CHECK (ends_on >= starts_on));',
    ],
  },
  {
    id: 'c4-sales-data-analysis',
    title: 'Sales Data Analysis',
    prompt: `Purchasing wants a **snapshot** of the books to reorder this week, as a real table called \`restock_list\` (not a view — it must not change when stock changes later).

Include every book that has **fewer than 5 copies** in stock **and has sold at least once** (its id appears in \`order_items\`) — there is no point reordering a book nobody buys. The table has exactly these four columns, in this order and with these names:

| column | value |
|---|---|
| \`book_id\` | the book's id |
| \`title\` | the book's title |
| \`stock\` | current stock |
| \`reorder_qty\` | copies needed to bring stock up to **25** (\`25 - stock\`) |`,
    dataset: 'bookstore',
    solution: `CREATE TABLE restock_list AS
SELECT id         AS book_id,
       title,
       stock,
       25 - stock AS reorder_qty
FROM books
WHERE stock < 5
  AND id IN (SELECT book_id FROM order_items);`,
    check: {
      kind: 'state',
      probes: [
        { sql: "SELECT type FROM sqlite_schema WHERE name = 'restock_list'", label: 'restock_list is a table (a snapshot), not a view' },
        { sql: "SELECT count(*) FROM pragma_table_info('restock_list')", label: 'restock_list has exactly four columns' },
        { sql: 'SELECT book_id, title, stock, reorder_qty FROM restock_list', label: 'restock_list holds the low-stock books that have sold, with the right reorder quantity' },
        { sql: 'SELECT count(*) FROM books', label: BOOKSTORE_TABLES },
      ],
    },
    hints: [
      'Start with a SELECT that returns the right rows and columns; then put `CREATE TABLE restock_list AS` in front of it.',
      'Rename columns with AS (`id AS book_id`), compute `25 - stock AS reorder_qty`, and test "has sold" with `id IN (SELECT book_id FROM order_items)`.',
      'CREATE TABLE restock_list AS\nSELECT id AS book_id, title, stock, ___ AS reorder_qty\nFROM books\nWHERE stock < 5 AND id IN (SELECT ___ FROM ___);',
    ],
    explanation: `Thirteen books qualify. Two other low-stock books — *Second Spring* and *Voice of the Valley* — have never been ordered, so they are left out. \`CREATE TABLE ... AS SELECT\` freezes the result at the moment you run it, which is exactly what a weekly snapshot needs; a \`CREATE VIEW\` with the same query would recalculate on every read and drift as stock changes.

Remember that the copy has no constraints and no primary key. If \`restock_list\` were going to be edited by an app, you would define it with \`CREATE TABLE\` (with a primary key and \`NOT NULL\` rules) and fill it with \`INSERT INTO restock_list (...) SELECT ...\` instead — the result here would be identical.`,
    difficulty: 'medium',
    wrongAnswers: [
      'CREATE TABLE restock_list AS SELECT id AS book_id, title, stock, 25 - stock AS reorder_qty FROM books WHERE stock < 5;',
      'CREATE TABLE restock_list AS SELECT id AS book_id, title, stock, 25 - stock AS reorder_qty FROM books WHERE stock <= 5 AND id IN (SELECT book_id FROM order_items);',
      'CREATE TABLE restock_list AS SELECT id AS book_id, title, stock, stock - 25 AS reorder_qty FROM books WHERE stock < 5 AND id IN (SELECT book_id FROM order_items);',
      'CREATE VIEW restock_list AS SELECT id AS book_id, title, stock, 25 - stock AS reorder_qty FROM books WHERE stock < 5 AND id IN (SELECT book_id FROM order_items);',
      'CREATE TABLE restock_list AS SELECT *, 25 - stock AS reorder_qty FROM books WHERE stock < 5 AND id IN (SELECT book_id FROM order_items);',
    ],
  },
  {
    id: 'c4-modifying-tables',
    title: 'Modifying Tables',
    prompt: `Two schema changes are due for \`customers\`. All existing data must be kept.

1. Marketing needs a **\`newsletter_opt_in\`** flag: an integer that is required, may only be **0 or 1**, and is **0** for every existing customer and for new customers unless they opt in.
2. The column **\`joined_at\`** is being renamed to **\`signup_date\`**.`,
    dataset: 'bookstore',
    solution: `ALTER TABLE customers
ADD COLUMN newsletter_opt_in INTEGER NOT NULL DEFAULT 0 CHECK (newsletter_opt_in IN (0, 1));

ALTER TABLE customers RENAME COLUMN joined_at TO signup_date;`,
    check: {
      kind: 'state',
      probes: [
        { sql: 'SELECT * FROM customers ORDER BY id', label: 'all 50 customers keep their data, plus newsletter_opt_in = 0' },
        { sql: 'SELECT id, signup_date, newsletter_opt_in FROM customers ORDER BY id', label: 'the sign-up dates now live in signup_date' },
        { sql: "SELECT count(*) FROM pragma_table_info('customers') WHERE name = 'joined_at'", label: 'the old column name joined_at is gone' },
        { sql: "INSERT INTO customers (first_name, last_name, country, signup_date) VALUES ('Test', 'Probe', 'UK', '2025-01-10')", label: 'a new customer can be added without newsletter_opt_in' },
        { sql: "SELECT newsletter_opt_in FROM customers WHERE last_name = 'Probe'", label: 'new customers default to newsletter_opt_in = 0' },
        {
          sql: "INSERT INTO customers (first_name, last_name, country, signup_date, newsletter_opt_in) VALUES ('Test', 'Two', 'UK', '2025-01-10', 2)",
          label: 'newsletter_opt_in can only be 0 or 1',
        },
        {
          sql: "INSERT INTO customers (first_name, last_name, country, signup_date, newsletter_opt_in) VALUES ('Test', 'Null', 'UK', '2025-01-10', NULL)",
          label: 'newsletter_opt_in is required (NOT NULL)',
        },
      ],
    },
    hints: [
      'Both changes are possible with ALTER TABLE — no rebuild needed. One ADD COLUMN, one RENAME COLUMN.',
      'An added column can carry `NOT NULL`, `DEFAULT` and `CHECK` at once, as long as the default passes the check.',
      'ALTER TABLE customers ADD COLUMN newsletter_opt_in INTEGER NOT NULL DEFAULT ___ CHECK (___);\nALTER TABLE customers RENAME COLUMN ___ TO ___;',
    ],
    explanation: `\`ADD COLUMN\` with \`NOT NULL DEFAULT 0\` is allowed because every existing row instantly gets a valid value; the \`CHECK\` is accepted because the default 0 passes it. \`RENAME COLUMN\` keeps the data and updates the schema — but remember that application code still saying \`joined_at\` will now fail, so in a real system the rename ships together with the code change.

Dropping \`joined_at\` and adding a fresh \`signup_date\` column would have produced the right *shape* with every sign-up date gone. And a flag without \`CHECK (... IN (0, 1))\` is only a flag until the first bug stores a 2.`,
    difficulty: 'medium',
    wrongAnswers: [
      'ALTER TABLE customers ADD COLUMN newsletter_opt_in INTEGER NOT NULL DEFAULT 0;\nALTER TABLE customers RENAME COLUMN joined_at TO signup_date;',
      'ALTER TABLE customers ADD COLUMN newsletter_opt_in INTEGER DEFAULT 0 CHECK (newsletter_opt_in IN (0, 1));\nALTER TABLE customers RENAME COLUMN joined_at TO signup_date;',
      'ALTER TABLE customers ADD COLUMN newsletter_opt_in INTEGER NOT NULL DEFAULT 1 CHECK (newsletter_opt_in IN (0, 1));\nALTER TABLE customers RENAME COLUMN joined_at TO signup_date;',
      'ALTER TABLE customers ADD COLUMN newsletter_opt_in INTEGER NOT NULL DEFAULT 0 CHECK (newsletter_opt_in IN (0, 1));\nALTER TABLE customers DROP COLUMN joined_at;\nALTER TABLE customers ADD COLUMN signup_date TEXT;',
      'ALTER TABLE customers ADD COLUMN newsletter_opt_in INTEGER NOT NULL CHECK (newsletter_opt_in IN (0, 1));\nALTER TABLE customers RENAME COLUMN joined_at TO signup_date;',
    ],
  },
  {
    id: 'c4-removing-table-data',
    title: 'Removing Table Data',
    prompt: `This database has three extra tables besides the bookstore: \`promotions\`, \`promotion_books\` (which links promotions to books — each row points at a promotion) and \`import_log\`. Two clean-up jobs:

1. The promotions feature is being retired: remove the **\`promotions\`** and **\`promotion_books\`** tables **completely**.
2. The nightly import's \`import_log\` is cleared before each run: remove **all its rows**, but **keep the table**, with its columns and rules, for tomorrow.

Don't touch any other table. Foreign keys are enforced.`,
    dataset: 'bookstore',
    setup: `CREATE TABLE promotions (
  id        INTEGER PRIMARY KEY,
  name      TEXT NOT NULL,
  starts_on TEXT NOT NULL,
  ends_on   TEXT NOT NULL
);
CREATE TABLE promotion_books (
  promotion_id INTEGER NOT NULL REFERENCES promotions(id),
  book_id      INTEGER NOT NULL REFERENCES books(id),
  discount_pct INTEGER NOT NULL,
  PRIMARY KEY (promotion_id, book_id)
);
CREATE TABLE import_log (
  id          INTEGER PRIMARY KEY,
  imported_at TEXT NOT NULL,
  message     TEXT NOT NULL
);
INSERT INTO promotions (id, name, starts_on, ends_on) VALUES
  (1, 'Summer of Mysteries', '2024-06-01', '2024-08-31'),
  (2, 'Back to School', '2024-08-15', '2024-09-15');
INSERT INTO promotion_books (promotion_id, book_id, discount_pct) VALUES
  (1, 1, 15), (1, 2, 15), (1, 5, 20), (2, 37, 10), (2, 47, 10);
INSERT INTO import_log (imported_at, message) VALUES
  ('2024-09-01 02:00:00', 'Imported 120 price updates'),
  ('2024-09-02 02:00:00', 'Imported 98 price updates'),
  ('2024-09-03 02:00:00', 'Skipped 3 rows with unknown ISBNs');`,
    solution: `DROP TABLE promotion_books;   -- the child first
DROP TABLE promotions;        -- then the parent it pointed at
DELETE FROM import_log;       -- empty, but keep the table`,
    check: {
      kind: 'state',
      probes: [
        { sql: "SELECT name FROM sqlite_schema WHERE type = 'table'", label: 'promotions and promotion_books are gone; import_log and the bookstore tables remain' },
        { sql: 'SELECT count(*) FROM import_log', label: 'import_log is empty' },
        { sql: "INSERT INTO import_log (imported_at, message) VALUES ('2024-09-04 02:00:00', 'Imported 101 price updates')", label: 'import_log can be written to again' },
        { sql: "INSERT INTO import_log (imported_at, message) VALUES ('2024-09-05 02:00:00', NULL)", label: 'import_log kept its rules (message is NOT NULL)' },
        { sql: 'SELECT count(*) FROM books', label: BOOKSTORE_TABLES },
      ],
    },
    hints: [
      'Two different operations: removing a table entirely (DROP TABLE) and removing all rows from a table you keep (DELETE without WHERE).',
      '`promotion_books` points at `promotions`. With foreign keys on, dropping the parent while the child still has rows pointing at it fails — so which table goes first?',
      'DROP TABLE ___;\nDROP TABLE ___;\nDELETE FROM ___;',
    ],
    explanation: `\`DROP TABLE promotions\` first would fail with *FOREIGN KEY constraint failed*: with foreign keys enabled, dropping a table implicitly deletes its rows, and \`promotion_books\` still points at them. Dropping the child first removes the references, and then the parent can go. Note that \`promotion_books\` also points at \`books\`, but that doesn't block anything — dropping a *child* never breaks its parents.

For \`import_log\`, \`DELETE FROM import_log;\` is SQLite's truncate: the table, its \`NOT NULL\` rules and its id column stay, and the next row starts again at id 1. \`TRUNCATE TABLE\` would be a syntax error here, and \`DROP TABLE\` would leave tomorrow's import with nowhere to write.`,
    difficulty: 'medium',
    wrongAnswers: [
      'DROP TABLE promotions;\nDROP TABLE promotion_books;\nDELETE FROM import_log;',
      'DROP TABLE promotion_books;\nDROP TABLE promotions;\nDROP TABLE import_log;',
      'DELETE FROM promotion_books;\nDELETE FROM promotions;\nDELETE FROM import_log;',
      'DROP TABLE promotion_books;\nDROP TABLE promotions;\nTRUNCATE TABLE import_log;',
    ],
  },
];
