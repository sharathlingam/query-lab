Choosing a column's type is a small decision you make hundreds of times, and it is hard to change later. You will read schemas written for PostgreSQL, MySQL and SQL Server as often as SQLite ones, so this lesson is a field guide: the type families every database has, what they are called in each, how to choose — and what SQLite actually does with each name.

## The cross-database map

| Kind of data | Standard / common names | PostgreSQL | MySQL | SQL Server | SQLite affinity |
|---|---|---|---|---|---|
| Whole numbers | `SMALLINT`, `INTEGER`, `BIGINT` | same | same, plus `TINYINT` | same, plus `TINYINT` | INTEGER (always up to 8 bytes) |
| Exact decimals | `DECIMAL(p,s)`, `NUMERIC(p,s)` | `NUMERIC` | `DECIMAL` | `DECIMAL`, `MONEY` | NUMERIC (not exact!) |
| Approximate decimals | `REAL`, `DOUBLE PRECISION`, `FLOAT` | `REAL`, `DOUBLE PRECISION` | `FLOAT`, `DOUBLE` | `REAL`, `FLOAT` | REAL |
| Short text with a limit | `VARCHAR(n)`, `CHAR(n)` | same | same | `VARCHAR(n)`, `NVARCHAR(n)` | TEXT (limit ignored) |
| Unlimited text | `TEXT`, `CLOB` | `TEXT` | `TEXT`, `LONGTEXT` | `VARCHAR(MAX)` | TEXT |
| Yes / no | `BOOLEAN` | `BOOLEAN` | `BOOLEAN` (= `TINYINT(1)`) | `BIT` | NUMERIC; use 0 / 1 |
| Date, time, both | `DATE`, `TIME`, `TIMESTAMP` | same, plus `TIMESTAMPTZ` | `DATE`, `TIME`, `DATETIME`, `TIMESTAMP` | `DATE`, `TIME`, `DATETIME2`, `DATETIMEOFFSET` | NUMERIC; store ISO text |
| Raw bytes | `BLOB`, `BINARY`, `VARBINARY` | `BYTEA` | `BLOB`, `VARBINARY` | `VARBINARY` | BLOB |
| Unique identifiers | `UUID` | `UUID` | `BINARY(16)` or `CHAR(36)` | `UNIQUEIDENTIFIER` | TEXT or BLOB |
| Documents | `JSON` | `JSON`, `JSONB` | `JSON` | `NVARCHAR(MAX)` + JSON functions (native `JSON` in the newest versions) | TEXT + JSON functions |

Everything in the last column follows from the affinity rules of the previous lesson. The rest of this lesson is about choosing well, and about the places where SQLite needs a little help to behave like the others.

## How to choose

- **Integers** for counts, quantities, years and ids. In SQLite every integer can hold up to 8 bytes, so `SMALLINT` versus `BIGINT` makes no difference; in other databases pick a size that leaves room to grow — ids in particular tend to outgrow 32 bits on busy systems.
- **Money and other exact quantities** must not use `REAL`/`FLOAT`, because floating point cannot store most decimal fractions exactly. Use `DECIMAL` in other databases, and integer cents in SQLite. The next lesson shows why.
- **Text**: use `TEXT` in SQLite and PostgreSQL. Use `VARCHAR(n)` where it matters to the database (MySQL indexes, SQL Server row sizes) or where the limit is a real business rule.
- **Identifiers made of digits** (phone numbers, postal codes, ISBNs) are text, not numbers.
- **Booleans** in SQLite are the integers 0 and 1; `TRUE` and `FALSE` are just other spellings of 1 and 0.
- **Dates and times** in SQLite are ISO-8601 text such as `'2024-03-28'` or `'2024-03-28 14:05:00'`, covered in detail two lessons from now.

## VARCHAR(10) does not limit anything in SQLite

In PostgreSQL, `VARCHAR(10)` rejects an 11-character string. In SQLite, the `(10)` is accepted and then ignored:

```sql run db=empty
CREATE TABLE tags (
  id  INTEGER PRIMARY KEY,
  tag VARCHAR(10)
);

INSERT INTO tags (tag) VALUES ('this tag is far too long for ten');

SELECT tag, length(tag) AS characters FROM tags;
```

Thirty-two characters, stored without complaint. If the length limit is a real rule — a coupon code, a two-letter country code — say so with a `CHECK` constraint, which SQLite does enforce:

```sql run db=empty expect-error
CREATE TABLE tags (
  id  INTEGER PRIMARY KEY,
  tag VARCHAR(10) NOT NULL CHECK (length(tag) <= 10)
);

INSERT INTO tags (tag) VALUES ('mystery');                            -- 7 characters: fine
INSERT INTO tags (tag) VALUES ('this tag is far too long for ten');   -- rejected
```

Keeping `VARCHAR(10)` alongside the `CHECK` documents the intent and keeps the definition portable; the `CHECK` does the actual work. `length()` counts characters, not bytes, so `'Ünïcode'` has length 7.

```exercise
c4-tag-length
```

> [!DIALECT]
> **MySQL** without strict mode *truncates* an over-long string to fit `VARCHAR(n)` and only issues a warning — data silently lost. **SQL Server** distinguishes `VARCHAR` (single-byte code page) from `NVARCHAR` (Unicode); use `NVARCHAR` for names and other human text. **PostgreSQL** treats `TEXT` and `VARCHAR` identically in performance, so many teams use `TEXT` plus a `CHECK` when they need a limit.

## Booleans are just 0 and 1

SQLite has no separate boolean class: comparisons return 1 or 0, and `TRUE`/`FALSE` are aliases for those numbers. A column declared `BOOLEAN` gets NUMERIC affinity, so it happily stores anything:

```sql run db=empty
CREATE TABLE flags (
  label     TEXT,
  is_active BOOLEAN
);

INSERT INTO flags VALUES ('typed TRUE', TRUE), ('text', 'yes'), ('two', 2);

SELECT label, is_active, typeof(is_active), 5 > 3 AS comparison
FROM flags;
```

`'yes'` is stored as text and `2` as an integer — neither is a sensible boolean. Constrain the column: `is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))`. Then `WHERE is_active = 1` (or simply `WHERE is_active`) is reliable.

## UUIDs and JSON

A **UUID** is a 128-bit random identifier such as `'3f2b8c1e-9d4a-4c7e-b1f0-6a2d5e8c9b14'`. Applications use them when ids must be generated on many machines without coordination, or must not be guessable in URLs. SQLite has no UUID type: store the 36-character text form in a `TEXT` column (readable), or the 16 raw bytes in a `BLOB` (compact). Other databases have a native type, as the table shows.

**JSON** documents are stored as `TEXT` in SQLite, and a family of JSON functions works on them. A `CHECK` with `json_valid()` stops malformed documents at the door:

```sql run db=empty
CREATE TABLE book_extras (
  book_id INTEGER PRIMARY KEY,
  details TEXT NOT NULL CHECK (json_valid(details))
);

INSERT INTO book_extras VALUES
  (1, '{"format": "ebook", "pages": 320, "languages": ["en", "fr"]}'),
  (2, '{"format": "audiobook", "minutes": 545}');

SELECT book_id,
       json_extract(details, '$.format') AS format,
       details ->> '$.pages'            AS pages
FROM book_extras;
```

`json_extract` and the `->>` operator pull a value out by path; a missing key gives `NULL`. JSON columns are useful for genuinely variable attributes, but if you find yourself filtering on the same key in every query, that key deserves a real column.

> [!WARNING]
> A declared type is documentation in SQLite, not enforcement. If a rule matters — a length limit, a boolean that must be 0 or 1, valid JSON — write it as a `CHECK` constraint or use a `STRICT` table. Otherwise the first buggy import will store whatever it likes.

> [!KEY]
> - Every database has the same families: integers, exact decimals, floating point, text, booleans, dates/times, bytes, UUIDs, JSON — the names differ.
> - Choose by meaning: integers for counts and ids, exact types (or integer cents) for money, `TEXT` for digit-strings, ISO text for dates in SQLite.
> - SQLite ignores length limits such as `VARCHAR(10)`; enforce them with `CHECK (length(col) <= 10)`.
> - Booleans are 0 and 1 in SQLite; add `CHECK (col IN (0, 1))` to keep them that way.
> - UUIDs live in `TEXT` or `BLOB`; JSON lives in `TEXT`, guarded by `CHECK (json_valid(col))`.
