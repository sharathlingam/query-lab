import { useEffect, useState } from 'react';
import { lastResultOf } from '../sql/results';
import { useSqlSession } from '../sql/useSqlSession';
import { CodeBlockLines } from './CodeLines';
import { WidgetFrame } from './WidgetFrame';

const PRESETS = [
  {
    label: 'Books in a category',
    sql: 'SELECT title, price FROM books WHERE category_id = 13',
    index: { name: 'idx_books_category', ddl: 'CREATE INDEX idx_books_category ON books(category_id)' },
  },
  {
    label: "A customer's orders",
    sql: 'SELECT id, order_date FROM orders WHERE customer_id = 15',
    index: { name: 'idx_orders_customer', ddl: 'CREATE INDEX idx_orders_customer ON orders(customer_id)' },
  },
  {
    label: 'Orders in December 2024',
    sql: "SELECT id, status FROM orders WHERE order_date >= '2024-12-01'",
    index: { name: 'idx_orders_date', ddl: 'CREATE INDEX idx_orders_date ON orders(order_date)' },
  },
  {
    label: 'Same, but a function on the column',
    sql: "SELECT id, status FROM orders WHERE strftime('%Y-%m', order_date) = '2024-12'",
    index: { name: 'idx_orders_date', ddl: 'CREATE INDEX idx_orders_date ON orders(order_date)' },
  },
  {
    label: 'Sort books by price',
    sql: 'SELECT title, price FROM books ORDER BY price',
    index: { name: 'idx_books_price', ddl: 'CREATE INDEX idx_books_price ON books(price)' },
  },
  {
    label: 'Covering index',
    sql: 'SELECT customer_id, order_date FROM orders WHERE customer_id = 15',
    index: { name: 'idx_orders_cust_date', ddl: 'CREATE INDEX idx_orders_cust_date ON orders(customer_id, order_date)' },
  },
  {
    label: 'Lookup by primary key',
    sql: 'SELECT title FROM books WHERE id = 42',
    index: null,
  },
];

type Node = { id: number; parent: number; detail: string; children: Node[] };

function badge(detail: string): { label: string; cls: string; note: string } {
  if (/COVERING INDEX/.test(detail)) return { label: 'COVERING', cls: 'bg-emerald-600 text-white', note: 'Answered entirely from the index — the table itself is never read.' };
  if (/^SEARCH/.test(detail)) return { label: 'SEARCH', cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300', note: 'Jumps straight to matching rows using a key or index.' };
  if (/^SCAN/.test(detail)) return { label: 'SCAN', cls: 'bg-rose-100 text-rose-800 dark:bg-rose-900/50 dark:text-rose-300', note: 'Reads every row of the table (or index). Fine for tiny tables, slow for big ones.' };
  if (/TEMP B-TREE/.test(detail)) return { label: 'TEMP SORT', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300', note: 'Builds a temporary structure to sort or group the rows.' };
  return { label: 'STEP', cls: 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300', note: '' };
}

function Tree({ nodes }: { nodes: Node[] }) {
  return (
    <ul className="space-y-1.5">
      {nodes.map((n) => {
        const b = badge(n.detail);
        return (
          <li key={n.id}>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${b.cls}`}>{b.label}</span>
              <code className="font-mono text-[12.5px]">{n.detail}</code>
            </div>
            {b.note && <div className="ml-1 text-xs text-zinc-500">{b.note}</div>}
            {n.children.length > 0 && (
              <div className="ml-4 mt-1.5 border-l border-zinc-300 pl-3 dark:border-zinc-700">
                <Tree nodes={n.children} />
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export default function QueryPlan() {
  const [i, setI] = useState(0);
  const preset = PRESETS[i];
  const s = useSqlSession('bookstore', undefined, 'qp');
  const [tree, setTree] = useState<Node[]>([]);
  const hasIndex = !!preset.index && !!s.schema?.indexes.some((x) => x.name === preset.index!.name);
  const { run, out } = s;

  useEffect(() => {
    void run(`EXPLAIN QUERY PLAN ${preset.sql}`);
  }, [preset.sql, hasIndex, run]);

  useEffect(() => {
    const r = out && lastResultOf(out);
    if (!r) return;
    const nodes: Node[] = r.rows.map((row) => ({ id: Number(row[0]), parent: Number(row[1]), detail: String(row[3]), children: [] }));
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const roots: Node[] = [];
    nodes.forEach((n) => (byId.get(n.parent) ? byId.get(n.parent)!.children.push(n) : roots.push(n)));
    setTree(roots);
  }, [out]);

  const toggleIndex = async () => {
    if (!preset.index) return;
    await run(hasIndex ? `DROP INDEX ${preset.index.name}` : preset.index.ddl);
  };

  return (
    <WidgetFrame title="Query plan explorer" subtitle="Live EXPLAIN QUERY PLAN on the bookstore">
      <div className="flex flex-wrap gap-1.5">
        {PRESETS.map((p, k) => (
          <button
            key={k}
            onClick={() => setI(k)}
            className={`rounded-full border px-2.5 py-1 text-xs ${k === i ? 'border-accent-600 bg-accent-700 text-white' : 'border-zinc-300 hover:border-accent-400 dark:border-zinc-700'}`}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="mt-3">
        <CodeBlockLines lines={[{ text: `EXPLAIN QUERY PLAN` }, { text: `${preset.sql};`, active: true }]} />
      </div>
      {preset.index ? (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button onClick={toggleIndex} className={`rounded-md px-3 py-1.5 text-sm font-medium ${hasIndex ? 'border border-zinc-300 dark:border-zinc-700' : 'bg-accent-700 text-white hover:bg-accent-800'}`} data-testid="toggle-index">
            {hasIndex ? 'Drop the index' : 'Create the index'}
          </button>
          <code className="font-mono text-xs text-zinc-500">{hasIndex ? `-- ${preset.index.ddl}` : preset.index.ddl}</code>
        </div>
      ) : (
        <p className="mt-3 text-sm text-zinc-500">No index needed: every table is already organised by its INTEGER PRIMARY KEY (the rowid).</p>
      )}
      <div className="mt-4 rounded-lg bg-zinc-50 p-3 dark:bg-zinc-900" data-testid="plan-tree">
        <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">Plan {hasIndex ? '(with index)' : preset.index ? '(no index)' : ''}</div>
        {s.out && !s.out.ok ? <div className="text-sm text-rose-600">{s.out.error}</div> : <Tree nodes={tree} />}
      </div>
      {i === 3 && hasIndex && (
        <p className="mt-2 text-sm text-amber-700 dark:text-amber-400">
          Even with the index, wrapping <code>order_date</code> in a function hides it from the index — compare with the previous preset. Write range conditions on the raw column instead.
        </p>
      )}
    </WidgetFrame>
  );
}
