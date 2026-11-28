import { useState } from 'react';
import { highlightSql } from '../markdown/highlight';
import { WidgetFrame } from './WidgetFrame';

const PARTS = [
  { sql: 'SELECT title, price', name: 'SELECT clause', required: 'Required', text: 'Lists the columns (or expressions) you want in the result, separated by commas. `*` means "every column".' },
  { sql: 'FROM books', name: 'FROM clause', required: 'Required when reading a table', text: 'Names the table the rows come from. Later you will join several tables here.' },
  { sql: 'WHERE price > 20', name: 'WHERE clause', required: 'Optional', text: 'A condition each row must satisfy to be kept. Rows where it is false or unknown are filtered out.' },
  { sql: 'ORDER BY price DESC', name: 'ORDER BY clause', required: 'Optional', text: 'Sorts the result. DESC = largest first; ASC (the default) = smallest first. Without ORDER BY, row order is not guaranteed.' },
  { sql: 'LIMIT 5', name: 'LIMIT clause', required: 'Optional', text: 'Returns at most this many rows. Combined with ORDER BY it gives you "the top 5".' },
  { sql: ';', name: 'Semicolon', required: 'Needed between statements', text: 'Marks the end of a statement. Optional for a single statement, required to separate several.' },
];

export default function QueryAnatomy() {
  const [active, setActive] = useState(0);
  const part = PARTS[active];
  return (
    <WidgetFrame title="Anatomy of a query" subtitle="Click each part">
      <div className="flex flex-wrap gap-1.5 font-mono text-[13px]">
        {PARTS.map((p, i) => (
          <button
            key={i}
            onClick={() => setActive(i)}
            onMouseEnter={() => setActive(i)}
            className={`rounded-md border px-2 py-1 transition-colors ${i === active ? 'border-amber-400 bg-amber-100 dark:border-amber-700 dark:bg-amber-900/40' : 'border-zinc-200 bg-zinc-50 hover:border-amber-300 dark:border-zinc-700 dark:bg-zinc-900'}`}
          >
            {highlightSql(p.sql)}
          </button>
        ))}
      </div>
      <div className="mt-4 rounded-lg bg-zinc-50 p-3 dark:bg-zinc-900">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-zinc-900 dark:text-white">{part.name}</span>
          <span className="rounded-full bg-zinc-200 px-2 py-0.5 text-[11px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">{part.required}</span>
        </div>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{part.text.split('`').map((s, i) => (i % 2 ? <code key={i} className="rounded bg-zinc-200 px-1 dark:bg-zinc-800">{s}</code> : s))}</p>
      </div>
      <p className="mt-3 text-sm text-zinc-500">
        Read it aloud: <em>"Select the title and price from books where the price is over 20, ordered by price from highest, and give me five."</em>
      </p>
    </WidgetFrame>
  );
}
