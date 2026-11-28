import { useState } from 'react';
import { WidgetFrame } from './WidgetFrame';

type Box = { name: string; x: number; y: number; cols: string[] };
const W = 168;
const HEAD = 26;
const ROW = 18;

const BOXES: Box[] = [
  { name: 'authors', x: 10, y: 10, cols: ['id', 'name', 'country', 'birth_year'] },
  { name: 'publishers', x: 10, y: 136, cols: ['id', 'name', 'country', 'founded_year'] },
  { name: 'categories', x: 10, y: 262, cols: ['id', 'name', 'parent_id'] },
  { name: 'books', x: 250, y: 40, cols: ['id', 'title', 'author_id', 'publisher_id', 'category_id', 'price', 'stock', 'pages', 'published_date'] },
  { name: 'reviews', x: 250, y: 270, cols: ['id', 'book_id', 'customer_id', 'rating', 'comment', 'created_at'] },
  { name: 'order_items', x: 480, y: 40, cols: ['id', 'order_id', 'book_id', 'quantity', 'unit_price'] },
  { name: 'orders', x: 710, y: 40, cols: ['id', 'customer_id', 'employee_id', 'order_date', 'status'] },
  { name: 'customers', x: 480, y: 220, cols: ['id', 'first_name', 'last_name', 'email', 'phone', 'city', 'country', 'joined_at', 'referred_by'] },
  { name: 'employees', x: 710, y: 220, cols: ['id', 'name', 'title', 'department', 'manager_id', 'salary', 'hire_date'] },
];

const EDGES: [string, string, string][] = [
  ['books', 'author_id', 'authors'],
  ['books', 'publisher_id', 'publishers'],
  ['books', 'category_id', 'categories'],
  ['categories', 'parent_id', 'categories'],
  ['order_items', 'book_id', 'books'],
  ['order_items', 'order_id', 'orders'],
  ['orders', 'customer_id', 'customers'],
  ['orders', 'employee_id', 'employees'],
  ['employees', 'manager_id', 'employees'],
  ['customers', 'referred_by', 'customers'],
  ['reviews', 'book_id', 'books'],
  ['reviews', 'customer_id', 'customers'],
];

const box = (n: string) => BOXES.find((b) => b.name === n)!;
const rowY = (b: Box, col: string) => b.y + HEAD + b.cols.indexOf(col) * ROW + ROW / 2;
const height = (b: Box) => HEAD + b.cols.length * ROW + 6;
const FKS = new Set(EDGES.map(([t, c]) => `${t}.${c}`));

function edgePath(from: string, col: string, to: string): string {
  const a = box(from);
  const b = box(to);
  const y1 = rowY(a, col);
  const y2 = rowY(b, 'id');
  if (a === b) {
    const x = a.x + W;
    return `M ${x} ${y1} C ${x + 34} ${y1}, ${x + 34} ${y2}, ${x} ${y2}`;
  }
  const aRight = a.x + W;
  const bRight = b.x + W;
  if (b.x >= aRight) return `M ${aRight} ${y1} C ${aRight + 40} ${y1}, ${b.x - 40} ${y2}, ${b.x} ${y2}`;
  if (bRight <= a.x) return `M ${a.x} ${y1} C ${a.x - 40} ${y1}, ${bRight + 40} ${y2}, ${bRight} ${y2}`;
  // vertically stacked: route on the left side
  return `M ${a.x} ${y1} C ${a.x - 50} ${y1}, ${b.x - 50} ${y2}, ${b.x} ${y2}`;
}

export default function ErDiagram({ highlight = [] }: { highlight?: string[] }) {
  const [hover, setHover] = useState<string | null>(null);
  const focus = hover ? [hover] : highlight;
  const isOn = (t: string) => focus.length === 0 || focus.includes(t);
  const edgeOn = ([t, , to]: [string, string, string]) => (hover ? t === hover || to === hover : focus.length === 0 || (focus.includes(t) && focus.includes(to)));

  return (
    <WidgetFrame title="Bookstore schema" subtitle="Hover a table to trace its relationships">
      <div className="overflow-x-auto scrollbar-thin">
        <svg viewBox="0 0 930 425" className="min-w-[780px]" role="img" aria-label="Entity relationship diagram of the bookstore database">
          {EDGES.map((e) => (
            <path
              key={e.join()}
              d={edgePath(...e)}
              fill="none"
              strokeWidth={edgeOn(e) ? 2 : 1.2}
              className={`transition-all ${edgeOn(e) ? 'stroke-accent-600 dark:stroke-accent-400' : 'stroke-zinc-300 dark:stroke-zinc-700'}`}
              markerEnd="url(#er-arrow)"
            />
          ))}
          <defs>
            <marker id="er-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" className="fill-accent-600 dark:fill-accent-400" />
            </marker>
          </defs>
          {BOXES.map((b) => (
            <g key={b.name} onMouseEnter={() => setHover(b.name)} onMouseLeave={() => setHover(null)} className={`cursor-default transition-opacity ${isOn(b.name) ? '' : 'opacity-35'}`}>
              <rect x={b.x} y={b.y} width={W} height={height(b)} rx={8} className="fill-white stroke-zinc-300 dark:fill-zinc-900 dark:stroke-zinc-700" />
              <rect x={b.x} y={b.y} width={W} height={HEAD} rx={8} className="fill-accent-700 dark:fill-accent-800" />
              <rect x={b.x} y={b.y + HEAD - 8} width={W} height={8} className="fill-accent-700 dark:fill-accent-800" />
              <text x={b.x + 10} y={b.y + 17} className="fill-white font-mono text-[12px] font-bold">
                {b.name}
              </text>
              {b.cols.map((c, i) => {
                const pk = c === 'id';
                const fk = FKS.has(`${b.name}.${c}`);
                return (
                  <text key={c} x={b.x + 10} y={b.y + HEAD + i * ROW + 13} className={`font-mono text-[11px] ${pk ? 'fill-amber-600 font-bold dark:fill-amber-400' : fk ? 'fill-sky-700 dark:fill-sky-400' : 'fill-zinc-700 dark:fill-zinc-300'}`}>
                    {pk ? '🔑 ' : fk ? '↗ ' : '   '}
                    {c}
                  </text>
                );
              })}
            </g>
          ))}
        </svg>
      </div>
      <div className="mt-2 flex flex-wrap gap-4 text-xs text-zinc-500">
        <span>
          <span className="font-bold text-amber-600">🔑 id</span> primary key
        </span>
        <span>
          <span className="text-sky-700 dark:text-sky-400">↗ x_id</span> foreign key (arrow points to the referenced table)
        </span>
        <span>Loops = a table referencing itself (managers, referrals, parent categories)</span>
      </div>
    </WidgetFrame>
  );
}
