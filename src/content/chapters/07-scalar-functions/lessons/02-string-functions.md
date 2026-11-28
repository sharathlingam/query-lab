Text is the messiest data you will handle. Names arrive with stray spaces, codes need padding with zeros, emails need splitting into user and domain, and a title has to become a URL. String functions let you clean, cut, join and format text inside the query, so every report and every application that reads it sees the same tidy values.

## The toolkit

```sql
length(text)                      -- number of characters
upper(text), lower(text)          -- change case
substr(text, start [, count])     -- cut out a piece (positions start at 1)
instr(text, find)                 -- position of the first match, 0 if none
trim(text [, chars])              -- strip from both ends (also ltrim, rtrim)
replace(text, find, replacement)  -- replace every occurrence
a || b                            -- join two strings
concat(a, b, ...)                 -- join, treating NULL as empty
concat_ws(separator, a, b, ...)   -- join with a separator, skipping NULLs
printf(format, ...)               -- format with padding and decimals (alias: format)
```

## Measuring and changing case

```sql run
SELECT name, length(name) AS chars, upper(name) AS upper_name, lower(name) AS lower_name
FROM publishers;
```

`length()` counts characters, including spaces and punctuation: `'Byte & Quill'` is 12.

> [!NOTE]
> SQLite's built-in `upper()` and `lower()` only change the 26 ASCII letters. `upper('café')` returns `'CAFé'`, and `lower('ÉCOLE')` returns `'École'`. Server databases such as PostgreSQL handle accented letters properly. If you store names in many languages, keep this in mind before relying on case conversion in SQLite.

## Cutting text apart

`substr(text, start, count)` returns `count` characters beginning at position `start`. Positions start at **1**, not 0. Leave out `count` to take everything to the end. A **negative** start counts from the end of the string, so `substr(title, -4)` is the last four characters.

`instr(text, find)` returns the position where `find` first appears, or 0 if it doesn't. Together they can split a value at a delimiter. Here each email is cut at the `@`:

```sql run
SELECT
  email,
  instr(email, '@')                        AS at_position,
  substr(email, 1, instr(email, '@') - 1)  AS username,
  substr(email, instr(email, '@') + 1)     AS domain,
  substr(email, -4)                        AS last_four
FROM customers
WHERE id <= 5;
```

The username is everything *before* the `@` (so the count is one less than its position); the domain starts one character *after* it. Customer 4 has no email, so every column is NULL for that row. Try `substr(email, 1, 1)` to get each customer's first letter.

> [!WARNING]
> `instr()` is case-sensitive: `instr('Neon Tide', 'tide')` is 0. If you split on a delimiter that might be missing, `instr()` returns 0, and `substr(email, 1, 0 - 1)` quietly returns an empty string instead of failing. Check for the 0 case when the data isn't guaranteed to contain the delimiter.

## Trimming and replacing

`trim()` removes characters from both ends; `ltrim()` only from the left, `rtrim()` only from the right. With one argument they remove spaces. With a second argument they remove any of the characters you list. That argument is a *set of characters*, not a word: `trim('xxhixy', 'xy')` strips every `x` and `y` from both ends and returns `'hi'`.

`replace(text, find, replacement)` swaps every occurrence of `find`. Nest it to clean several characters at once.

```sql run
SELECT
  '[' || trim('   Neon Tide  ') || ']'  AS trimmed,
  ltrim('000742', '0')                 AS no_leading_zeros,
  rtrim('Sale!!!', '!')                AS calmer,
  trim('--Fantasy--', '-')             AS no_dashes,
  replace('+1-555-744-3391', '-', '')  AS digits_only,
  replace(replace('+1-555-744-3391', '+1-', ''), '-', ' ') AS local_format;
```

The `[` and `]` in the first column make the removed spaces visible.

## Joining strings: `||`, `concat()` and `concat_ws()`

All three glue text together, but they disagree about NULL, and that difference matters in real data.

```sql run
SELECT
  id,
  first_name || ' ' || email                 AS with_pipes,
  concat(first_name, ' ', email)             AS with_concat,
  concat_ws(' | ', first_name, email, phone) AS with_concat_ws
FROM customers
WHERE id IN (1, 2, 4, 13);
```

- `||` follows the NULL-in, NULL-out rule: customer 4 has no email, so the whole string becomes NULL.
- `concat()` treats NULL as an empty string: you get `'Ethan '` with a trailing space.
- `concat_ws()` ("with separator") **skips** NULL arguments, so there are no doubled separators. Customer 1 has no phone and simply gets `'Sara | sara.brown@example.com'`. Customer 13 has neither email nor phone and gets just `'Mateo'`.

> [!WARNING]
> A single NULL inside a chain of `||` erases the entire result. If any piece might be missing, use `concat_ws()`, or replace the NULL first with `coalesce(email, '')` (covered in the Logical Functions lesson).

> [!DIALECT]
> PostgreSQL behaves like SQLite: `||` returns NULL, `concat()` ignores NULLs. In **MySQL**, `||` means logical OR unless a server mode changes it, and `CONCAT()` returns NULL if *any* argument is NULL; only `CONCAT_WS()` skips NULLs. **SQL Server** joins strings with `+` (NULL in, NULL out) and also offers `CONCAT()` and `CONCAT_WS()`, which ignore NULLs.

## Formatting with `printf()`

`printf(format, value, ...)` (also spelled `format()`) builds a string from a template. Each `%` placeholder is filled with the next value:

| Placeholder | Meaning | Example | Result |
|---|---|---|---|
| `%s` | text | `printf('%s!', 'Hi')` | `Hi!` |
| `%d` | whole number | `printf('%d copies', 7)` | `7 copies` |
| `%.2f` | number with 2 decimals | `printf('%.2f', 22.5)` | `22.50` |
| `%5d` / `%-5d` | pad to width 5, right / left aligned | `printf('%5d', 42)` | `   42` |
| `%05d` | pad with zeros | `printf('%05d', 42)` | `00042` |
| `%%` | a literal percent sign | `printf('%d%%', 15)` | `15%` |

```sql run
SELECT
  printf('ORD-%05d', id)        AS order_number,
  order_date,
  printf('%-10s|', status)      AS padded_status,
  printf('$%.2f', 22.5)         AS money,
  '$' || 22.5                   AS naive_money
FROM orders
LIMIT 5;
```

Compare the last two columns: concatenating a number gives `$22.5`, while `%.2f` always shows two decimals. Zero-padded order numbers and fixed-width columns are where `printf()` shines.

Two small relatives: `unicode('A')` returns the character's code point (65), and `char(72, 105)` builds a string from code points (`'Hi'`). They're handy for characters that are hard to type, such as `char(9733)` for a star.

## Building values from data

Real tasks combine these pieces. Employee names are stored in one column, so here `instr()` finds the space, and the parts become a company email:

```sql
SELECT
  name,
  substr(name, 1, instr(name, ' ') - 1)                AS first_name,
  lower(replace(name, ' ', '.')) || '@bookstore.example' AS work_email
FROM employees;
```

Initials, slugs and codes all follow this recipe: cut the pieces you need, change their case, glue them back together.

```exercise
c7-customer-initials
```

```exercise
c7-book-slugs
```

## Case-insensitive comparisons

`=` compares text exactly, so `'neon tide'` does not equal `'Neon Tide'`. Three ways around it:

```sql run
SELECT title FROM books WHERE lower(title) = lower('NEON tide');
-- Also try:
--   WHERE title = 'neon tide'                  (no rows: = is case-sensitive)
--   WHERE title = 'neon tide' COLLATE NOCASE   (one row)
--   WHERE title LIKE 'neon tide'               (one row: LIKE ignores ASCII case)
```

`COLLATE NOCASE` tells SQLite to compare this one expression ignoring ASCII case. You can also declare it on a column (`title TEXT COLLATE NOCASE`) so that every comparison on that column ignores case.

> [!PERF]
> `lower(title) = ...` has to compute `lower()` for every row, which rules out a normal index on `title`, just as you saw in the previous lesson. If you search case-insensitively all the time, declare the column (or an index on it) with `COLLATE NOCASE`, or build an index on the expression `lower(title)`.

> [!KEY]
> - `substr()` positions start at 1; a negative start counts from the end. Pair it with `instr()` to split text at a delimiter.
> - `trim()`'s second argument is a *set of characters* to strip; `replace()` swaps every occurrence and can be nested.
> - `||` returns NULL if any piece is NULL; `concat()` treats NULL as empty; `concat_ws()` skips NULLs and their separators.
> - `printf()` handles padding (`%05d`), alignment (`%-10s`) and fixed decimals (`%.2f`).
> - `=` is case-sensitive; use `lower()` on both sides, `COLLATE NOCASE`, or `LIKE` for case-insensitive matches.
