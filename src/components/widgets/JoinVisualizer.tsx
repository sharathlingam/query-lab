import { useMemo, useState } from 'react';
import { CodeBlockLines } from './CodeLines';
import { MiniTable, Seg, WidgetFrame, type Cell } from './WidgetFrame';

type JoinType = 'inner' | 'left' | 'right' | 'full' | 'cross';
const AUTHORS = [
  { id: 1, name: 'Mara' },
  { id: 2, name: 'Elias' },
  { id: 3, name: 'Priya' },
  { id: 4, name: 'Leo' },
];
const BOOKS = [
  { title: 'Orbit of Glass', author_id: 2 },
  { title: 'The Last Signal', author_id: 2 },
  { title: 'Indexes Explained', author_id: 3 },
  { title: 'Untitled Draft', author_id: 9 },
];

const SQL: Record<JoinType, string[]> = {
  inner: ['SELECT a.name, b.title', 'FROM authors a', 'INNER JOIN books b ON b.author_id = a.id;'],
  left: ['SELECT a.name, b.title', 'FROM authors a', 'LEFT JOIN books b ON b.author_id = a.id;'],
  right: ['SELECT a.name, b.title', 'FROM authors a', 'RIGHT JOIN books b ON b.author_id = a.id;'],
  full: ['SELECT a.name, b.title', 'FROM authors a', 'FULL OUTER JOIN books b ON b.author_id = a.id;'],
  cross: ['SELECT a.name, b.title', 'FROM authors a', 'CROSS JOIN books b;'],
};

const EXPLAIN: Record<JoinType, string> = {
  inner: 'Only pairs where the ON condition is true. Leo (no books) and "Untitled Draft" (no matching author) disappear.',
  left: 'Every author appears. Authors without a match get NULLs for the book columns — Leo is kept with title = NULL.',
  right: 'Every book appears. "Untitled Draft" has no matching author, so name is NULL. (Supported in SQLite 3.39+.)',
  full: 'Everything from both sides: matched pairs, plus unmatched authors and unmatched books padded with NULLs.',
  cross: 'Every author paired with every book (4 × 4 = 16 rows), no condition at all. Rarely what you want by accident!',
};

type Out = { name: Cell; title: Cell; a?: number; b?: number };

function compute(type: JoinType): Out[] {
  const out: Out[] = [];
  if (type === 'cross') {
    AUTHORS.forEach((a, ai) => BOOKS.forEach((b, bi) => out.push({ name: a.name, title: b.title, a: ai, b: bi })));
    return out;
  }
  const matchedB = new Set<number>();
  AUTHORS.forEach((a, ai) => {
    let any = false;
    BOOKS.forEach((b, bi) => {
      if (b.author_id === a.id) {
        out.push({ name: a.name, title: b.title, a: ai, b: bi });
        matchedB.add(bi);
        any = true;
      }
    });
    if (!any && (type === 'left' || type === 'full')) out.push({ name: a.name, title: null, a: ai });
  });
  if (type === 'right' || type === 'full') BOOKS.forEach((b, bi) => !matchedB.has(bi) && out.push({ name: null, title: b.title, b: bi }));
  if (type === 'right') out.sort((x, y) => (x.b ?? 0) - (y.b ?? 0));
  return out;
}

function Venn({ type }: { type: JoinType }) {
  const left = type === 'left' || type === 'full' || type === 'cross';
  const right = type === 'right' || type === 'full' || type === 'cross';
  const fill = 'fill-accent-500/60';
  const empty = 'fill-transparent';
  return (
    <svg viewBox="0 0 120 70" className="h-16 w-28" aria-hidden>
      <defs>
        <clipPath id="jv-l">
          <circle cx="45" cy="35" r="28" />
        </clipPath>
      </defs>
      <circle cx="45" cy="35" r="28" className={left ? fill : empty} />
      <circle cx="75" cy="35" r="28" className={right ? fill : empty} />
      <circle cx="75" cy="35" r="28" clipPath="url(#jv-l)" className="fill-accent-600" />
      <circle cx="45" cy="35" r="28" className="fill-none stroke-zinc-500" strokeWidth="1.5" />
      <circle cx="75" cy="35" r="28" className="fill-none stroke-zinc-500" strokeWidth="1.5" />
      <text x="28" y="38" className="fill-zinc-700 text-[9px] dark:fill-zinc-200">A</text>
      <text x="88" y="38" className="fill-zinc-700 text-[9px] dark:fill-zinc-200">B</text>
    </svg>
  );
}

export default function JoinVisualizer({ type: initial = 'inner' }: { type?: JoinType }) {
  const [type, setType] = useState<JoinType>(initial);
  const [hover, setHover] = useState<number | null>(null);
  const rows = useMemo(() => compute(type), [type]);
  const usedA = new Set(rows.map((r) => r.a).filter((x) => x !== undefined));
  const usedB = new Set(rows.map((r) => r.b).filter((x) => x !== undefined));
  const h = hover !== null ? rows[hover] : undefined;

  const srcCls = (used: boolean, hot: boolean) =>
    hot ? 'bg-amber-200 dark:bg-amber-800/60' : used ? 'bg-accent-50 dark:bg-accent-950/40' : 'opacity-35';

  return (
    <WidgetFrame
      title="JOIN visualizer"
      controls={
        <Seg
          label="Join type"
          value={type}
          onChange={(t) => {
            setType(t);
            setHover(null);
          }}
          options={[
            { value: 'inner', label: 'INNER' },
            { value: 'left', label: 'LEFT' },
            { value: 'right', label: 'RIGHT' },
            { value: 'full', label: 'FULL' },
            { value: 'cross', label: 'CROSS' },
          ]}
        />
      }
    >
      <div className="flex flex-wrap items-center gap-4">
        <Venn type={type} />
        <div className="min-w-0 flex-1">
          <CodeBlockLines lines={SQL[type].map((t) => ({ text: t }))} />
        </div>
      </div>
      <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">{EXPLAIN[type]}</p>
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        <MiniTable
          caption="authors (A)"
          columns={['id', 'name']}
          rows={AUTHORS.map((a) => [a.id, a.name])}
          rowClass={(i) => srcCls(usedA.has(i), h?.a === i)}
        />
        <MiniTable
          caption="books (B)"
          columns={['title', 'author_id']}
          rows={BOOKS.map((b) => [b.title, b.author_id])}
          rowClass={(i) => srcCls(usedB.has(i), h?.b === i)}
        />
        <MiniTable
          caption={`result — ${rows.length} row${rows.length === 1 ? '' : 's'} (hover one)`}
          columns={['name', 'title']}
          rows={rows.map((r) => [r.name, r.title])}
          onRowEnter={setHover}
          onRowLeave={() => setHover(null)}
          rowClass={(i) => (i === hover ? 'bg-amber-200 dark:bg-amber-800/60' : '')}
        />
      </div>
    </WidgetFrame>
  );
}
