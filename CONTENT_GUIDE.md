# Query Lab — Content Authoring Guide

How to write lessons, exercises, challenges and quizzes for Query Lab. Read all of it before writing. Chapter 1 (`src/content/chapters/01-introduction/`) is the reference example of structure and tone — read it too.

## 1. Ground rules

- **Original content only.** Write every sentence, example and exercise yourself. Do not copy or closely paraphrase any existing course, book, tutorial or documentation. The course outline is generic SQL topics; the explanations must be ours.
- **SQLite is the engine** (SQLite 3.54 via sql.js, in the browser). Every runnable example must work in SQLite. When other databases (PostgreSQL, MySQL, SQL Server, Oracle) differ in a way a working developer would hit, say so in a `> [!DIALECT]` callout.
- **Accuracy beats coverage.** If unsure how SQLite behaves, test it: `sqlite3 :memory: ".read src/data/bookstore.sql" "SELECT ..."` (system sqlite3 is 3.51 — close enough; the validator uses the real engine).
- **The learner is a capable adult** who may never have written SQL. Second person ("you"), plain words, short paragraphs. Explain *why*, not just *what*. No filler, no hype, no emoji.
- Use the bookstore domain for examples. Invent small inline tables only when a concept needs a tiny, controlled dataset (e.g. JOIN edge cases) — create them inside the snippet with `db=empty`.

## 2. Files

Each chapter is a folder `src/content/chapters/NN-slug/`:

```
index.ts        chapter meta + ordered lesson list (imports lesson .md with ?raw)
lessons/NN-lesson-slug.md
exercises.ts    inline "Try it" exercises embedded in lessons (export const exercises: Exercise[])
challenges.ts   end-of-chapter challenges (export const challenges: Exercise[])
quiz.ts         end-of-chapter quiz (export const quiz: QuizQuestion[])
```

`index.ts` shape:

```ts
import type { Chapter } from '../../types';
import { challenges } from './challenges';
import { exercises } from './exercises';
import { quiz } from './quiz';
import selectBasics from './lessons/01-select-fundamentals.md?raw';

const chapter: Chapter = {
  slug: 'sql-basics',
  number: 2,
  title: 'SQL Basics',
  summary: 'One sentence.',
  lessons: [{ slug: 'select-fundamentals', title: 'SELECT Fundamentals', minutes: 10, body: selectBasics }],
  exercises,
  challenges,
  quiz,
};
export default chapter;
```

Only edit files inside your own chapter folders. `src/content/course.ts` already registers every chapter. Types are in `src/content/types.ts`.

## 3. Lesson markdown

Do **not** start with an `# H1` — the page renders the title. Use `##` for sections, `###` for sub-sections.

### Fences

| Fence | Renders |
|---|---|
| ` ```sql ` | Static, highlighted SQL (syntax illustrations, things that shouldn't be run) |
| ` ```sql run ` | **Live, editable playground** on the bookstore DB. Learner can edit and re-run. |
| ` ```sql run db=empty ` | Live playground on an empty DB (put `CREATE TABLE`/`INSERT` in the snippet) |
| ` ```sql run expect-error ` | Live playground whose snippet *intentionally* fails (to show an error message) |
| ` ```exercise ` | Inline graded exercise. Body = the exercise id (must be in this chapter's `exercises.ts`) |
| ` ```widget ` | Interactive visual. First line = widget name, optional following lines = JSON props |
| ` ```text ` | Plain preformatted text (e.g. a sketch of a table) |

Each playground has its own database session: state persists across runs of *that* snippet until **Reset** (which restores the data but keeps the learner's edited code; **Revert** restores the original code). Snippets are independent of each other. Only the *last* result set of a snippet is shown as a table (earlier statements get a one-line summary), so put the SELECT you want learners to look at last.

Dataset quirks beyond those listed in section 6: 64 orders predate the customer's `joined_at`; 3 referred customers joined before their referrer. FTS4 is available (FTS5 is not).

### Callouts

```md
> [!TIP]
> Useful shortcut or habit.

> [!NOTE]
> Side information.

> [!WARNING]
> A trap that causes wrong results or data loss.

> [!DIALECT]
> How PostgreSQL / MySQL / SQL Server differ.

> [!PERF]
> Performance consequence.

> [!KEY]
> - Key takeaway bullets — use exactly once, at the end of every lesson.
```

### Widgets

| Name | Props | Use in |
|---|---|---|
| `execution-order` | — | Logical order of SELECT clauses, with intermediate rows at each step |
| `query-anatomy` | — | Clickable breakdown of a SELECT statement's clauses |
| `null-logic` | — | Three-valued logic truth tables + comparisons with NULL |
| `er-diagram` | `{"highlight": ["books","authors"]}` optional | Bookstore schema diagram |
| `join-visualizer` | `{"type": "left"}` optional: inner/left/right/full/cross | Interactive JOIN types on two tiny tables |
| `set-ops` | — | UNION / UNION ALL / INTERSECT / EXCEPT Venn |
| `group-by` | — | Rows collapsing into groups with an aggregate |
| `recursive-cte` | — | Step through the iterations of a recursive CTE |
| `window-frame` | — | PARTITION BY / ORDER BY / frame visualiser |
| `query-plan` | — | EXPLAIN QUERY PLAN with and without an index |

Use a widget where it genuinely makes the idea click; at most one or two per lesson.

### Lesson template (aim for 900–1,600 words; 3–6 `sql run` blocks; 1–2 inline exercises)

1. **Hook / mental model** — what problem this solves, in one or two short paragraphs, plus an analogy or picture if it helps.
2. **Syntax** — a static ` ```sql ` block showing the general shape.
3. **Worked examples** — 3–6 progressive ` ```sql run ` blocks, each preceded by one or two sentences saying what to notice and followed (when useful) by what the result shows. Encourage tinkering: "Change `>` to `>=` and run it again."
4. **Pitfalls** — `> [!WARNING]` for real traps (NULL surprises, integer division, missing WHERE on UPDATE, etc.).
5. **Dialect notes** — `> [!DIALECT]` where relevant.
6. **Performance note** — `> [!PERF]` only where it matters.
7. **Inline exercise(s)** — ` ```exercise ` blocks placed right after the concept they practise.
8. **Key takeaways** — one `> [!KEY]` callout with 3–6 bullets, at the end.

Inline code for identifiers: `price`, `books`. Keywords in prose are written in caps: SELECT, WHERE.

## 4. Exercises and challenges (`Exercise` type)

```ts
{
  id: 'c2-cheap-fiction',            // ^c<chapterNumber>-[a-z0-9-]+$, globally unique
  title: 'Cheap Fiction',
  prompt: `Markdown. State the business question AND the exact output contract:
which columns (and their order / aliases if they matter), which rows, and the sort order including tie-breakers.`,
  dataset: 'bookstore',               // or 'empty'
  setup: undefined,                   // optional SQL applied before learner AND solution SQL (runs with foreign keys OFF)
  starter: undefined,                 // optional editor pre-fill (must NOT already pass)
  solution: `SELECT ...;`,
  check: { kind: 'result', ordered: true },   // see below
  hints: ['gentle nudge', 'more specific', 'nearly the answer (but not the full query)'],
  explanation: `Markdown shown after solving: why it works, an alternative approach, a pitfall.`,
  difficulty: 'easy' | 'medium' | 'hard',
  wrongAnswers: ['plausible mistake 1', 'plausible mistake 2'],  // each MUST fail grading
}
```

### Checks

- **`{ kind: 'result' }`** — compares the learner's last result set to the solution's. Rows compared as a multiset (order ignored), column *names* ignored, column count and order matter, numbers compared by value (floats to 10 significant digits; `'2024'` equals `2024`).
  - `ordered: true` when the prompt asks for sorted output. **The prompt must then specify a total order** (add a tie-breaker such as `then by title` or `then by id`) — otherwise a correct answer can fail on ties. The validator requires ORDER BY in the solution.
  - `checkColumnNames: true` only when the prompt explicitly asks for aliases (the aliases lesson, mostly).
  - If a result involves non-integer math (averages, percentages), tell the learner exactly how to round (`ROUND(x, 2)`), otherwise valid answers fail.
- **`{ kind: 'state', probes: [{ sql, label }] }`** — for INSERT/UPDATE/DELETE/CREATE/ALTER/DROP/INDEX/TRIGGER tasks. The learner's SQL runs on a fresh DB, the solution on another fresh DB, then each probe runs on both, in order, and outcomes must match (same rows, or both raise an error).
  - Probe the resulting data: `SELECT * FROM customers`. Probe results are compared as multisets (row order is ignored), so ORDER BY in a probe is only for readability.
  - When both databases reject a probe, they must reject it for the same *kind* of reason (constraint violation vs. missing table/column vs. other), so a misnamed column can't pass a constraint probe.
  - Probe schema: `SELECT name, type, "notnull", pk FROM pragma_table_info('members') ORDER BY cid` (include `type` only if the prompt specifies types exactly).
  - Probe constraints with statements that should be accepted or rejected: `INSERT INTO members(email) VALUES (NULL)` → if the solution's schema rejects it, the learner's must too. Put accepted-row probes before rejected ones; probes run sequentially on the same DB.
  - Labels are shown to the learner on failure — write them as the rule being checked: `'email is required (NOT NULL)'`.
  - Indexes: `SELECT detail FROM (EXPLAIN QUERY PLAN SELECT ...)` is NOT valid SQL; instead probe `SELECT name FROM pragma_index_list('books')` or `SELECT count(*) FROM sqlite_schema WHERE type='index' AND tbl_name='books'`, or probe `SELECT * FROM pragma_index_info('<index name>')` if the prompt fixes the index name.

### Quality bar

- Challenges are realistic business questions ("Which customers haven't ordered in 2024?"), not syntax drills. Inline exercises can be smaller and drill one idea.
- Every exercise gets **2+ `wrongAnswers`**: the mistakes a learner actually makes (forgot DISTINCT, used `= NULL`, INNER instead of LEFT JOIN, WHERE instead of HAVING, off-by-one in BETWEEN, missing tie-breaker...). The validator proves each fails — if one passes, your check or data is too weak; fix the prompt/check, don't delete the wrong answer.
- Solutions must return at least one row (result checks), and `SELECT 'nothing'` must fail (validator checks both).
- Hints: three steps — concept → which clause/function → near-solution skeleton with blanks (e.g. `SELECT ... FROM books WHERE ___ ORDER BY ___`).
- Difficulty: easy ≈ one clause; medium ≈ 2–3 concepts combined; hard ≈ multi-step reasoning (subquery/CTE/window, edge cases with NULLs).

## 5. Quizzes (`QuizQuestion`)

```ts
{ id: 'q1', prompt: 'Markdown (may include ```sql blocks)', options: ['...','...','...','...'], answer: 2, explanation: '...' }
```

- 8 questions per chapter. `answer` is an index, or an array of indexes for "select all that apply" (use 1–2 of those per quiz).
- Mix: concept checks, **predict-the-output** (show a query + tiny table, ask what it returns), **spot-the-bug**, and "which query answers X".
- Distractors must be plausible misconceptions, not jokes. Options are distinct strings; markdown allowed (wrap SQL in backticks).
- The explanation says why the right answer is right *and* why the tempting wrong one is wrong.

## 6. The bookstore database

Generated deterministically by `scripts/build-seed.ts` into `src/data/bookstore.sql`. Read that SQL file for exact values. Never edit it by hand.

| Table | Rows | Columns |
|---|---|---|
| publishers | 8 | id, name (UNIQUE), country, founded_year |
| authors | 25 | id, name, country (nullable), birth_year (nullable) |
| categories | 16 | id, name (UNIQUE), parent_id → categories (3-level tree: Technology > Programming > Web Development) |
| books | 60 | id, title, author_id → authors, publisher_id → publishers (nullable), category_id → categories, price REAL, stock INTEGER, pages (nullable), published_date TEXT 'YYYY-MM-DD' |
| customers | 50 | id, first_name, last_name, email (UNIQUE, nullable), phone (nullable), city (nullable), country, joined_at 'YYYY-MM-DD', referred_by → customers (nullable) |
| employees | 15 | id, name, title, department, manager_id → employees (CEO has NULL), salary INTEGER, hire_date |
| orders | 220 | id, customer_id → customers, employee_id → employees (NULL = online order), order_date 'YYYY-MM-DD' (2023-01-09 … 2024-12-31), status ∈ pending/shipped/delivered/cancelled |
| order_items | 374 | id, order_id → orders, book_id → books, quantity, unit_price (sometimes 10% below list price) |
| reviews | 122 | id, book_id, customer_id, rating 1–5, comment (nullable), created_at |

Deliberate quirks to teach with: 6 customers have NULL email, 13 NULL phone, 3 NULL city; 9 customers never ordered; 6 books never ordered; 3 books have NULL publisher (self-published); 5 NULL pages; 5 out of stock (stock = 0); duplicate prices (e.g. ten books at 14.99); 2 authors with no books (ids 24, 25); category `Poetry` has no books; 10 customers were referred by another customer; employees form a 4-level hierarchy; 26 cancelled orders; "The Clockmaker's Alibi" has an apostrophe.

`customers.joined_at` is the date the customer joined the loyalty programme. About half of ordering customers placed orders *before* joining — treat those as guest purchases (Chapter 8's "New Customer Analysis" does this).

Revenue of an order line is `quantity * unit_price`. Cancelled orders usually should be excluded from revenue — say so explicitly in prompts.

## 7. SQLite facts worth teaching (verified on the engine)

- `5 / 2` is `2` (integer division); `5 / 2.0` is `2.5`.
- `LIKE` is case-insensitive for ASCII; `=` and `GLOB` are case-sensitive.
- Double-quoted `"text"` falls back to a string literal if no such column exists (legacy quirk) — always use single quotes for text.
- Type affinity: declared types are hints unless the table is `STRICT`.
- Dates are TEXT (ISO-8601), REAL (julianday) or INTEGER (unix epoch); functions `date()`, `time()`, `datetime()`, `strftime()`, `julianday()`, `unixepoch()`, `timediff()`; modifiers like `'+1 month'`, `'start of month'`, `'weekday 0'`. `date('2024-01-31', '+1 month')` is `2024-03-02`.
- Available: window functions, FILTER clause on aggregates, `RIGHT`/`FULL OUTER JOIN`, `RETURNING`, `INSERT ... ON CONFLICT DO UPDATE` (upsert), `UPDATE ... FROM`, generated columns, `STRICT` tables, `iif()`, `concat()`, `concat_ws()`, `format()`/`printf()`, `string_agg()`, `group_concat(x, sep ORDER BY ...)`, math functions (`ceil`, `floor`, `sqrt`, `pow`, `ln`, `mod`, `trunc`), JSON functions.
- Rounding: `round()` rounds halves away from zero, but binary floats bite: `round(2.675, 2)` is `2.67`. A negative digits argument is treated as 0.
- `%` truncates operands to integers (`17.5 % 5` = 2); `mod()` does not. `log(x)` is base 10. Division by zero returns NULL.
- Multi-argument `max(a, b)` / `min(a, b)` return NULL if any argument is NULL. `concat_ws(NULL, ...)` is NULL; `concat()` treats NULL as ''.
- `upper()`/`lower()` only change ASCII letters; LIKE is case-insensitive only for ASCII.
- `CAST('abc' AS INTEGER)` is `0` (no error). `strftime(...)` returns TEXT, so `strftime('%Y', d) = 2021` matches nothing.
- The `'floor'` date modifier clamps month-end overflow (`date('2024-01-31', '+1 month', 'floor')`).
- A scalar subquery returning several rows silently uses the first row (other databases raise an error).
- `RECURSIVE` is optional in `WITH`; derived tables don't need an alias; `AS MATERIALIZED` / `AS NOT MATERIALIZED` work.
- Nested `/* */` comments are not supported; `#` is not a comment.
- Not available: `median`, stored procedures, FTS5, `ALTER COLUMN` type changes.
- `PRAGMA foreign_keys` is ON in every Query Lab database.

Grader note: numbers and numeric-looking text compare equal (`'2024'` = `2024`), so exercises cannot require a value's *type* — only its value.

Content tests have no query timeout: never put an unbounded recursive CTE in a ` ```sql run ` block (use a static block, or an outer LIMIT).

## 8. Validate as you go

```bash
pnpm vitest run tests/content.test.ts -t "sql-basics"     # one chapter
pnpm typecheck
```

The content test checks: every `sql run` snippet executes (or fails if `expect-error`), every exercise/widget fence resolves, every inline exercise is used exactly once, ids/hints/prompts are well-formed, each solution passes its own check and returns rows, `SELECT 'nothing'` and the starter fail, every `wrongAnswers` entry fails, quizzes have valid answers. A chapter is done when its tests pass and `pnpm typecheck` is clean.
