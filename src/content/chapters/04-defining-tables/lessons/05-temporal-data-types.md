Almost every table has a date in it somewhere: when an order was placed, when a customer joined, when a promotion ends. Dates look simple until you have to sort them, compare them across time zones or stop someone from storing "next Tuesday". This lesson is about how to **store** dates and times so that all of that stays easy. (Calculating with them — adding a month, the difference between two dates — is covered in the Scalar Functions chapter.)

SQLite has no dedicated date type. You store dates in one of three ways:

| Representation | Example | Good for |
|---|---|---|
| ISO-8601 **TEXT** | `'2024-03-28'`, `'2024-03-28 14:05:00'` | Almost everything: readable, sortable, works with all date functions |
| **INTEGER** unix epoch | `1711634700` (seconds since 1970-01-01 UTC; this is 2024-03-28 14:05:00) | Compact timestamps, data from other systems |
| **REAL** Julian day | `2460398.0868055555` | Rarely used directly; handy for day arithmetic |

The bookstore — and this course — uses ISO text. Here is why.

## ISO dates sort correctly as text

An ISO date writes the largest unit first, with fixed widths: four-digit year, two-digit month, two-digit day. That means alphabetical order *is* chronological order. Other formats don't have that property:

```sql run db=empty
CREATE TABLE signings (
  event    TEXT,
  us_date  TEXT,   -- MM/DD/YYYY
  iso_date TEXT    -- YYYY-MM-DD
);
INSERT INTO signings VALUES
  ('Winter reading night', '12/01/2024', '2024-12-01'),
  ('Spring launch',        '03/02/2025', '2025-03-02'),
  ('New year sale',        '01/15/2025', '2025-01-15');

SELECT event, us_date, iso_date
FROM signings
ORDER BY us_date;
```

Sorting by `us_date` puts January 2025 *before* December 2024, because the text is compared character by character and `'01'` comes before `'12'`. Press **Reset**, change `ORDER BY us_date` to `ORDER BY iso_date` and run it again: now the order is right. Comparisons work the same way, which is why plain text conditions on the bookstore's dates are correct:

```sql run
SELECT id, order_date, status
FROM orders
WHERE order_date >= '2024-12-24'
ORDER BY order_date;
```

The zero-padding is essential. `'2024-9-30'` sorts *after* `'2024-10-05'`, because `'9'` is greater than `'1'`. Always store `'2024-09-30'`.

> [!WARNING]
> When a column holds date **and** time, `BETWEEN '2024-12-01' AND '2024-12-31'` misses everything after midnight on the 31st: `'2024-12-31 18:00:00'` is greater than `'2024-12-31'`. For date-time ranges, use a half-open range: `created_at >= '2024-12-01' AND created_at < '2025-01-01'`.

## Defaults: recording when something happened

A very common requirement is "remember when this row was created". SQLite provides three keywords that read the clock — `CURRENT_TIMESTAMP`, `CURRENT_DATE` and `CURRENT_TIME` — and they make perfect defaults:

```sql run db=empty
CREATE TABLE IF NOT EXISTS audit_events (
  id         INTEGER PRIMARY KEY,
  action     TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_on TEXT NOT NULL DEFAULT CURRENT_DATE
);

INSERT INTO audit_events (action) VALUES ('price change');

SELECT * FROM audit_events;
```

The application never has to send the time; the database fills it in, in ISO format: `'YYYY-MM-DD HH:MM:SS'` for `CURRENT_TIMESTAMP` and `'YYYY-MM-DD'` for `CURRENT_DATE`. Wait a few seconds and run it again: thanks to `IF NOT EXISTS` the table is kept, and a second row appears with a later time. An expression works as a default too, as long as it is wrapped in parentheses: `DEFAULT (datetime('now'))` stores the same thing.

```exercise
c4-audit-log
```

## Time zones: store UTC

Look closely at the time in the previous result: unless you live on UTC, it is not your local time. `CURRENT_TIMESTAMP` and `datetime('now')` are always **UTC**, and that is the right default for storage. A UTC timestamp is unambiguous; a local one is not (which of the two 01:30s on the night the clocks go back?). The rule most teams follow: **store UTC, convert to local time only for display**, in the application.

If incoming data carries an offset, SQLite's date functions convert it to UTC for you:

```sql run db=empty
SELECT datetime('2024-06-01 09:00:00+05:30') AS india_9am_as_utc,
       unixepoch('2024-01-01 00:00:00')       AS as_epoch_seconds,
       datetime(1704067200, 'unixepoch')      AS epoch_back_to_text,
       datetime('now')                        AS now_in_utc;
```

9:00 in India (UTC+5:30) is 03:30 UTC. The second and third columns convert between ISO text and a **unix epoch** — the number of seconds since 1970-01-01 00:00:00 UTC. Epoch integers are compact and time-zone-free, and you will meet them in logs and data from other systems. They are unreadable to humans, though, so convert them with `datetime(x, 'unixepoch')` when you look at them.

## Validating dates with CHECK

A `TEXT` column accepts any text: `'2025-02-30'`, `'03/01/2025'`, `'soon'`. To accept only real ISO dates, use the fact that `date()` normalises valid input and returns `NULL` for garbage:

```sql run db=empty
SELECT date('2024-03-28')            AS valid,
       date('2025-02-29')            AS no_such_day,
       date('2024-3-28')             AS not_zero_padded,
       date('03/28/2024')            AS us_format,
       date('soon')                  AS nonsense,
       date('2024-03-28 14:05:00')   AS has_a_time;
```

A valid date comes back unchanged. An impossible day rolls over (`'2025-02-29'` becomes `'2025-03-01'`), wrong formats give `NULL`, and a date-time is cut down to its date. So "the value is a valid ISO date" is exactly `date(d) IS d`:

```sql run db=empty expect-error
CREATE TABLE launches (
  id          INTEGER PRIMARY KEY,
  title       TEXT NOT NULL,
  launch_date TEXT NOT NULL CHECK (date(launch_date) IS launch_date)
);

INSERT INTO launches (title, launch_date) VALUES ('Leap-day special', '2024-02-29');  -- valid
INSERT INTO launches (title, launch_date) VALUES ('Impossible day',   '2025-02-29');  -- rejected
```

Why `IS` and not `=`? For `'soon'`, `date('soon')` is `NULL`, and `NULL = 'soon'` is `NULL` — and a `CHECK` whose result is `NULL` **passes**. `IS` treats `NULL` as a value, so `NULL IS 'soon'` is false and the row is rejected. (The CHECK lesson comes back to this loophole.) For a full timestamp, the same trick works with `datetime(col) IS col`.

> [!NOTE]
> You cannot use the current time inside a `CHECK` — `CHECK (launch_date >= date('now'))` fails with *non-deterministic use of date() in a CHECK constraint*. A constraint must give the same answer whenever it is evaluated; "not in the past" is a rule for the application, or for a trigger.

> [!DIALECT]
> Other databases have real temporal types: `DATE`, `TIME` and `TIMESTAMP` everywhere, plus a time-zone-aware type — **PostgreSQL** `TIMESTAMPTZ` (stores an instant in UTC, displays in the session's zone), **SQL Server** `DATETIMEOFFSET`, **Oracle** `TIMESTAMP WITH TIME ZONE`. In **MySQL**, `TIMESTAMP` is converted to UTC for storage while `DATETIME` is stored as written. PostgreSQL and Oracle also have an `INTERVAL` type for durations (`INTERVAL '7 days'`); SQLite expresses durations as modifiers instead, such as `date(d, '+7 days')`. Those databases reject `'2025-02-30'` on insert by themselves — in SQLite, the `CHECK` above is what gives you the same safety.

> [!KEY]
> - SQLite stores dates as ISO-8601 TEXT (preferred), unix-epoch INTEGER or Julian-day REAL.
> - Zero-padded ISO text (`'2024-09-30'`) sorts and compares correctly as plain text.
> - `DEFAULT CURRENT_TIMESTAMP` records when a row was created — in UTC. Store UTC; convert for display.
> - For date-time ranges, use `>= start AND < next_day` rather than `BETWEEN`.
> - Validate with `CHECK (date(col) IS col)` — `IS`, not `=`, so that garbage (which makes `date()` return NULL) is rejected.
