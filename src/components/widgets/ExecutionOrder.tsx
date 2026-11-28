import { CodeBlockLines } from './CodeLines';
import { MiniTable, StepControls, WidgetFrame, type Cell } from './WidgetFrame';
import { usePlayer } from './usePlayer';

type Book = { title: string; category: string; price: number };
const BOOKS: Book[] = [
  { title: 'A Quiet Poison', category: 'Mystery', price: 14.99 },
  { title: 'The Harbour Detective', category: 'Mystery', price: 9.99 },
  { title: 'Midnight at Wren Hall', category: 'Mystery', price: 16.99 },
  { title: 'The Ember Crown', category: 'Fantasy', price: 18.99 },
  { title: 'The Tin Dragon', category: 'Fantasy', price: 12.99 },
  { title: 'Ashes Remember', category: 'Fantasy', price: 8.99 },
  { title: 'Why Bridges Stand', category: 'Science', price: 24.99 },
  { title: 'Oceans in Motion', category: 'Science', price: 19.99 },
  { title: 'Counting Clouds', category: 'Children', price: 9.99 },
  { title: 'Clean Functions', category: 'Programming', price: 39.99 },
];

const SQL_LINES = [
  { text: 'SELECT category, COUNT(*) AS books, ROUND(AVG(price), 2) AS avg_price', clause: 'SELECT', written: 1 },
  { text: 'FROM books', clause: 'FROM', written: 2 },
  { text: 'WHERE price > 10', clause: 'WHERE', written: 3 },
  { text: 'GROUP BY category', clause: 'GROUP BY', written: 4 },
  { text: 'HAVING COUNT(*) >= 2', clause: 'HAVING', written: 5 },
  { text: 'ORDER BY books DESC, category', clause: 'ORDER BY', written: 6 },
  { text: 'LIMIT 2;', clause: 'LIMIT', written: 7 },
];

const GROUP_COLORS: Record<string, string> = {
  Mystery: 'bg-sky-50 dark:bg-sky-950/40',
  Fantasy: 'bg-violet-50 dark:bg-violet-950/40',
  Science: 'bg-emerald-50 dark:bg-emerald-950/40',
  Programming: 'bg-amber-50 dark:bg-amber-950/40',
  Children: 'bg-rose-50 dark:bg-rose-950/40',
};

const kept = BOOKS.filter((b) => b.price > 10);
const groups = [...new Set(kept.map((b) => b.category))].map((c) => {
  const rows = kept.filter((b) => b.category === c);
  return { category: c, books: rows.length, avg: Math.round((rows.reduce((s, b) => s + b.price, 0) / rows.length) * 100) / 100 };
});
const having = groups.filter((g) => g.books >= 2);
const sorted = [...having].sort((a, b) => b.books - a.books || a.category.localeCompare(b.category));

interface Stage {
  clause: string;
  title: string;
  text: string;
  columns: string[];
  rows: Cell[][];
  rowClass?: (i: number) => string;
}

const STAGES: Stage[] = [
  {
    clause: 'FROM',
    title: '1. FROM — pick the source rows',
    text: 'The database starts with every row of the table named in FROM (and any JOINs). Nothing is filtered yet.',
    columns: ['title', 'category', 'price'],
    rows: BOOKS.map((b) => [b.title, b.category, b.price]),
  },
  {
    clause: 'WHERE',
    title: '2. WHERE — filter individual rows',
    text: 'Each row is tested against the condition. Rows where it is not TRUE are discarded (struck through). Aggregates do not exist yet, so WHERE cannot use COUNT() or AVG().',
    columns: ['title', 'category', 'price'],
    rows: BOOKS.map((b) => [b.title, b.category, b.price]),
    rowClass: (i) => (BOOKS[i].price > 10 ? '' : 'line-through opacity-40'),
  },
  {
    clause: 'GROUP BY',
    title: '3. GROUP BY — form groups',
    text: 'Surviving rows are gathered into one group per distinct category (colour = group). From here on, each group will become one output row.',
    columns: ['category', 'title', 'price'],
    rows: [...kept].sort((a, b) => a.category.localeCompare(b.category)).map((b) => [b.category, b.title, b.price]),
    rowClass: (i) => GROUP_COLORS[[...kept].sort((a, b) => a.category.localeCompare(b.category))[i].category],
  },
  {
    clause: 'HAVING',
    title: '4. HAVING — filter whole groups',
    text: 'Now aggregates exist, so groups can be filtered by them. Programming has only one book, so its group is dropped.',
    columns: ['category', 'COUNT(*)'],
    rows: groups.map((g) => [g.category, g.books]),
    rowClass: (i) => (groups[i].books >= 2 ? GROUP_COLORS[groups[i].category] : 'line-through opacity-40'),
  },
  {
    clause: 'SELECT',
    title: '5. SELECT — compute the output columns',
    text: 'Only now are the SELECT expressions evaluated and aliases (books, avg_price) created. That is why standard SQL will not let WHERE refer to an alias.',
    columns: ['category', 'books', 'avg_price'],
    rows: having.map((g) => [g.category, g.books, g.avg]),
  },
  {
    clause: 'ORDER BY',
    title: '6. ORDER BY — sort the result',
    text: 'Sorting happens after SELECT, so ORDER BY can use the alias books. Ties on books are broken by category.',
    columns: ['category', 'books', 'avg_price'],
    rows: sorted.map((g) => [g.category, g.books, g.avg]),
  },
  {
    clause: 'LIMIT',
    title: '7. LIMIT — keep the first N rows',
    text: 'Finally, only the first two rows of the sorted result are returned.',
    columns: ['category', 'books', 'avg_price'],
    rows: sorted.map((g) => [g.category, g.books, g.avg]),
    rowClass: (i) => (i < 2 ? 'bg-accent-50 dark:bg-accent-950/40' : 'line-through opacity-40'),
  },
];

export default function ExecutionOrder() {
  const p = usePlayer(STAGES.length - 1);
  const stage = STAGES[p.step];
  return (
    <WidgetFrame title="Logical query processing order" subtitle="How SQL evaluates the clauses you write" controls={<StepControls max={STAGES.length - 1} {...p} />}>
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div>
          <CodeBlockLines
            lines={SQL_LINES.map((l) => ({
              text: l.text,
              active: l.clause === stage.clause,
              done: STAGES.findIndex((s) => s.clause === l.clause) < p.step,
              badge: String(STAGES.findIndex((s) => s.clause === l.clause) + 1),
            }))}
          />
          <p className="mt-2 text-xs text-zinc-500">Badges show the order the database evaluates each clause — different from the order you write them.</p>
        </div>
        <div>
          <div className="font-semibold text-zinc-900 dark:text-white">{stage.title}</div>
          <p className="mt-1 mb-3 text-sm text-zinc-600 dark:text-zinc-400">{stage.text}</p>
          <MiniTable columns={stage.columns} rows={stage.rows} rowClass={stage.rowClass} />
        </div>
      </div>
      <p className="mt-3 text-xs text-zinc-400">Sample of 10 books for illustration.</p>
    </WidgetFrame>
  );
}
