In most databases, a column's type is a hard rule: declare a column `INTEGER` and the database refuses `'hello'`. SQLite takes a different, more relaxed approach — and if you come from another database, or go to one later, the difference will surprise you at least once. This lesson explains exactly how SQLite thinks about types, and how to make it strict when you want it to be.

The key idea: **in SQLite, values have types; columns have preferences.**

## Five storage classes

Every value SQLite stores belongs to one of five storage classes. The `typeof()` function tells you which:

```sql run db=empty
SELECT typeof(42)      AS a_whole_number,
       typeof(4.2)     AS a_decimal,
       typeof('42')    AS some_text,
       typeof(NULL)    AS missing_value,
       typeof(x'2A')   AS raw_bytes;
```

| Storage class | Holds | Examples |
|---|---|---|
| `INTEGER` | Whole numbers, up to 8 bytes | `42`, `-7`, `0` |
| `REAL` | 8-byte floating-point numbers | `4.2`, `19.99`, `1e10` |
| `TEXT` | Strings | `'Neon Tide'`, `'2024-03-28'` |
| `BLOB` | Bytes, stored exactly as given | images, files, `x'2A'` |
| `NULL` | The missing value | `NULL` |

There is no separate date, boolean or decimal class. Dates are stored as text or numbers (a later lesson shows how), and booleans are the integers 0 and 1.

## Type affinity: a column's preference

When you declare `price REAL`, SQLite records a preference — the column's **type affinity** — and tries to convert incoming values to it. If the conversion works without losing information, the converted value is stored; otherwise the value is stored as it is. Watch the same text `'123'` land in five differently-declared columns:

```sql run db=empty
CREATE TABLE affinity_demo (
  as_integer INTEGER,
  as_real    REAL,
  as_numeric NUMERIC,
  as_text    TEXT,
  untyped               -- no declared type at all
);

INSERT INTO affinity_demo VALUES ('123', '123', '123', '123', '123');
INSERT INTO affinity_demo VALUES ('abc', 'abc', '3.0', 123, '123');

SELECT typeof(as_integer), typeof(as_real), typeof(as_numeric),
       typeof(as_text), typeof(untyped)
FROM affinity_demo;
```

Row 1: `'123'` became an integer in the `INTEGER` and `NUMERIC` columns, a real (123.0) in the `REAL` column, stayed text in the `TEXT` column, and stayed exactly as given in the untyped column. Row 2 shows the limits: `'abc'` cannot be converted to a number, so it is **stored as text, even in an INTEGER column** — no error. `'3.0'` in the `NUMERIC` column became the integer 3, and the number `123` in the `TEXT` column became the text `'123'`.

> [!NOTE]
> The playground prints REAL values the way JavaScript does, so `123.0` is displayed as `123`. When the storage class matters, ask `typeof()` rather than trusting the display.

### How a declared type becomes an affinity

SQLite does not keep a list of valid type names. It looks at the text of the declared type and applies these rules, **in this order**:

| If the declared type... | Affinity | So these all map there |
|---|---|---|
| contains `INT` | INTEGER | `INT`, `INTEGER`, `BIGINT`, `SMALLINT`, `TINYINT` |
| contains `CHAR`, `CLOB` or `TEXT` | TEXT | `TEXT`, `VARCHAR(255)`, `CHAR(2)`, `NVARCHAR`, `CLOB` |
| contains `BLOB`, or is empty | BLOB (store as given) | `BLOB`, no type |
| contains `REAL`, `FLOA` or `DOUB` | REAL | `REAL`, `FLOAT`, `DOUBLE`, `DOUBLE PRECISION` |
| anything else | NUMERIC | `NUMERIC`, `DECIMAL(10,2)`, `BOOLEAN`, `DATE`, `DATETIME`, `STRING` |

That last row hides the most famous trap. `STRING` sounds like text, but it contains none of the magic substrings, so it gets **NUMERIC** affinity:

```sql run db=empty
CREATE TABLE contacts (
  name        TEXT,
  postal_code STRING,       -- looks like text, behaves like a number
  phone       VARCHAR(20)   -- contains CHAR, so TEXT affinity
);

INSERT INTO contacts VALUES ('Ana', '02134', '0044 20 7946 0000');

SELECT name, postal_code, typeof(postal_code), phone, typeof(phone)
FROM contacts;
```

The postal code lost its leading zero and became the integer 2134. For identifiers made of digits — postal codes, phone numbers, ISBNs, account numbers — always declare `TEXT`: you never do arithmetic on them, and their leading zeros matter.

```exercise
c4-keep-leading-zeros
```

## STRICT tables: real type checking

Since version 3.37, SQLite can enforce declared types properly. Add the keyword `STRICT` after the closing parenthesis. A strict table accepts only the types `INTEGER` (or `INT`), `REAL`, `TEXT`, `BLOB` and `ANY`, and rejects a value that cannot be converted to the column's type without loss:

```sql run db=empty expect-error
CREATE TABLE stock_counts (
  book_id  INTEGER NOT NULL,
  quantity INTEGER NOT NULL
) STRICT;

INSERT INTO stock_counts VALUES (1, 12);        -- fine
INSERT INTO stock_counts VALUES (2, '15');      -- fine: '15' converts to 15 exactly
INSERT INTO stock_counts VALUES (3, 'twelve');  -- rejected
```

The first two rows are stored (both as integers); the third fails with *cannot store TEXT value in INTEGER column stock_counts.quantity*. Replace `'twelve'` with `2.5` and run again after **Reset**: a strict `INTEGER` column refuses a fractional REAL too.

Strict tables also refuse type names they don't know. `CREATE TABLE t (code VARCHAR(10)) STRICT;` fails with *unknown datatype*, because only the five names above are allowed. Use `ANY` for a column that should deliberately accept anything.

> [!TIP]
> For new tables, `STRICT` gives you the behaviour you probably expected in the first place. The bookstore database uses ordinary (non-strict) tables because that is still the default and what you will meet in most existing SQLite files.

```exercise
c4-strict-counts
```

## Why SQLite works this way

SQLite started life as an embedded database for scripting languages like Tcl, where every value can be a string or a number depending on context. Flexible typing made it easy to drop into those programs, and SQLite keeps it today for backward compatibility: billions of existing database files rely on it. Affinity is the compromise — the declared type still steers how values are stored, which keeps numbers sorting and comparing like numbers in the common case, without ever rejecting a write.

The cost is that the database will not catch type mistakes for you unless you ask it to — with `STRICT`, or with `CHECK` constraints, which a later lesson covers.

> [!DIALECT]
> **PostgreSQL**, **SQL Server** and **Oracle** enforce declared types strictly: inserting `'abc'` into an integer column is an error, and they have real `DATE`, `BOOLEAN` and `DECIMAL` types. **MySQL** is strict in its default `STRICT_TRANS_TABLES` mode, but with strict mode switched off it silently converts bad values (`'abc'` becomes `0`) and truncates long strings with only a warning. Code that "worked" on SQLite can fail on these databases the first time a badly-typed value arrives — another reason to use `STRICT` tables or `CHECK` constraints.

> [!KEY]
> - SQLite values have one of five storage classes: INTEGER, REAL, TEXT, BLOB, NULL — check with `typeof()`.
> - A declared type only sets the column's **affinity**: SQLite converts values when it can, and otherwise stores them unchanged without an error.
> - Affinity comes from substrings of the type name: `INT` → INTEGER; `CHAR`/`CLOB`/`TEXT` → TEXT; `BLOB` or none → BLOB; `REAL`/`FLOA`/`DOUB` → REAL; anything else → NUMERIC (including `STRING`).
> - Store digit-strings such as postal codes and phone numbers as `TEXT`.
> - `STRICT` tables enforce `INTEGER`, `REAL`, `TEXT`, `BLOB` or `ANY` and reject values of the wrong type.
