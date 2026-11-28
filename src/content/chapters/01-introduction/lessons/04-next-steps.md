You now know what a database is, what SQL looks like and which kinds of statements exist. This lesson shows how to get the most out of Query Lab, then walks you through the bookstore database you'll be querying for the rest of the course.

## How the course is organised

Each chapter has three parts:

1. **Lessons** — explanations with live examples. Read, run, then *change* the examples. Breaking a query on purpose and reading the error is one of the fastest ways to learn.
2. **A quiz** — 8 questions that check your understanding of the ideas. You need 70% to pass, and you can retake it.
3. **Challenges** — realistic questions about the bookstore, graded automatically. This is where the learning sticks.

Lessons also contain small **Try it** exercises right after the idea they practise.

## Using the editors

Every code box works the same way:

- **Run** (<kbd>⌘/Ctrl</kbd> + <kbd>Enter</kbd>) executes everything in the editor and shows the last result.
- **Format** tidies the SQL layout.
- **Schema** lists every table and column. Click *preview* next to a table to see its first rows.
- **Reset** puts the *database* back the way it started (your code stays, so you can re-run it on fresh data).
- **Revert** puts the *code* back to the original example.
- Start typing a table or column name to get autocomplete suggestions.

Each editor keeps its own copy of the database. If you run a `CREATE TABLE` twice you'll get "table already exists" — that's the database remembering your first run. Press **Reset** to start over.

Try it on this one — run it, then change `5` to `10`, then add `ORDER BY price` before `LIMIT`:

```sql run
SELECT title, price FROM books LIMIT 5;
```

## How exercises are graded

In exercises and challenges you have two buttons:

- **Run** — just runs your SQL so you can see what it returns. Use it as often as you like.
- **Submit** (<kbd>⌘/Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>Enter</kbd>) — checks your answer.

Submit runs your query on a fresh copy of the database and compares its result with a reference answer:

- **Rows** must match exactly — no missing rows, no extra rows.
- **Columns** must match in number and order. Their *names* usually don't matter unless the task asks for specific aliases.
- **Row order** only matters when the task asks for sorted output.
- For tasks that *change* data or structure, the checker inspects the database afterwards (and tries inserting good and bad rows to test your constraints).

If you're wrong, you'll see which rows are missing or unexpected, or a plain-English explanation of any error. Stuck? Ask for up to three hints, each more specific than the last. After all three you can reveal the solution — but try once more first: the struggle is what makes it stick.

> [!TIP]
> Open **Show expected output** before you start writing. Knowing the shape of the answer — which columns, roughly how many rows — makes most tasks much easier.

## A tour of the bookstore

The bookstore sells books online and in physical stores. Here's how its tables relate:

```widget
er-diagram
```

- **books** are written by **authors**, released by **publishers** and filed under **categories** (categories nest: Technology → Programming → Web Development).
- **customers** place **orders**; each order has one or more **order_items**, each item being a book with a quantity and the price paid.
- **employees** handle in-store orders (online orders have no employee) and report to managers, who are employees too.
- **customers** write **reviews** of books they bought.

Spend a couple of minutes exploring. Use the Schema panel's *preview* links, or edit this query to look at each table in turn:

```sql run
SELECT * FROM orders LIMIT 10;
```

A few things worth noticing as you explore — later lessons rely on them:

- Some cells say `NULL`. That means "no value" — a customer who didn't give a phone number, a book with unknown page count. NULL has surprising rules; you'll learn them in the next chapter.
- Prices are decimal numbers like `14.99`; dates are text like `'2024-03-15'`.
- An order's `status` is one of `pending`, `shipped`, `delivered` or `cancelled`.

```exercise
c1-explore-categories
```

## Study tips

- **Type the examples, don't just read them.** Muscle memory matters with syntax.
- **Predict before you run.** Guess the number of rows or the first value, then check. Wrong guesses are where learning happens.
- **Use your notes.** Every lesson has a notes box (saved in your browser). Write down the queries you'd want to find again.
- **Come back daily.** Short, frequent sessions beat long, rare ones — the home page tracks your streak.
- **Use the Playground** for free exploration and the **Reference** page when you forget a function's name.

> [!KEY]
> - Lessons → quiz → challenges, in every chapter.
> - **Run** to explore, **Submit** to be graded; rows must match, column names usually don't, order only if asked.
> - Each editor has its own database; **Reset** restores the data, **Revert** restores the code.
> - Use hints in order; reveal the solution last.
> - Explore the bookstore tables now — every chapter builds on them.
