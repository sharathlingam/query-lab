import { useState } from 'react';
import { CodeBlockLines } from './CodeLines';
import { Seg, WidgetFrame } from './WidgetFrame';

type Op = 'UNION' | 'UNION ALL' | 'INTERSECT' | 'EXCEPT';
const A = ['London', 'Berlin', 'Toronto', 'Mumbai', 'London'];
const B = ['Berlin', 'Sydney', 'Toronto', 'Dublin'];

function apply(op: Op): string[] {
  const setB = new Set(B);
  const setA = new Set(A);
  switch (op) {
    case 'UNION ALL':
      return [...A, ...B];
    case 'UNION':
      return [...new Set([...A, ...B])];
    case 'INTERSECT':
      return [...setA].filter((x) => setB.has(x));
    case 'EXCEPT':
      return [...setA].filter((x) => !setB.has(x));
  }
}

const EXPLAIN: Record<Op, string> = {
  UNION: 'Rows from either query, with duplicates removed (London appears once). Removing duplicates requires sorting or hashing — extra work.',
  'UNION ALL': 'Rows from both queries stacked as-is, duplicates kept (London twice, Berlin and Toronto from both sides). Fastest; use it when you know there are no duplicates or want them.',
  INTERSECT: 'Only rows that appear in both results.',
  EXCEPT: 'Rows from the first query that do not appear in the second. Order matters: A EXCEPT B ≠ B EXCEPT A.',
};

export default function SetOps() {
  const [op, setOp] = useState<Op>('UNION');
  const result = apply(op);
  const onlyA = op === 'UNION' || op === 'UNION ALL' || op === 'EXCEPT';
  const both = op !== 'EXCEPT';
  const onlyB = op === 'UNION' || op === 'UNION ALL';
  const on = 'fill-accent-500/70';
  const off = 'fill-zinc-100 dark:fill-zinc-800';
  return (
    <WidgetFrame title="Set operators" controls={<Seg label="Operator" value={op} options={['UNION', 'UNION ALL', 'INTERSECT', 'EXCEPT'] as const} onChange={setOp} />}>
      <div className="grid items-start gap-4 md:grid-cols-[auto_minmax(0,1fr)]">
        <svg viewBox="0 0 200 120" className="mx-auto h-36 w-60" aria-hidden>
          <defs>
            <clipPath id="so-a">
              <circle cx="75" cy="60" r="50" />
            </clipPath>
            <mask id="so-onlyA">
              <rect width="200" height="120" fill="white" />
              <circle cx="125" cy="60" r="50" fill="black" />
            </mask>
            <mask id="so-onlyB">
              <rect width="200" height="120" fill="white" />
              <circle cx="75" cy="60" r="50" fill="black" />
            </mask>
          </defs>
          <circle cx="75" cy="60" r="50" mask="url(#so-onlyA)" className={`transition-colors ${onlyA ? on : off}`} />
          <circle cx="125" cy="60" r="50" mask="url(#so-onlyB)" className={`transition-colors ${onlyB ? on : off}`} />
          <circle cx="125" cy="60" r="50" clipPath="url(#so-a)" className={`transition-colors ${both ? 'fill-accent-600' : off}`} />
          <circle cx="75" cy="60" r="50" className="fill-none stroke-zinc-500" />
          <circle cx="125" cy="60" r="50" className="fill-none stroke-zinc-500" />
          <text x="40" y="64" className="fill-zinc-800 text-[11px] font-semibold dark:fill-zinc-100">A</text>
          <text x="152" y="64" className="fill-zinc-800 text-[11px] font-semibold dark:fill-zinc-100">B</text>
        </svg>
        <div>
          <CodeBlockLines
            lines={[
              { text: '-- A: cities of customers who ordered in 2023' },
              { text: 'SELECT city FROM orders_2023' },
              { text: op, active: true },
              { text: '-- B: cities of customers who ordered in 2024' },
              { text: 'SELECT city FROM orders_2024;' },
            ]}
          />
          <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">{EXPLAIN[op]}</p>
        </div>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {[
          ['A', A],
          ['B', B],
          [`Result (${result.length})`, result],
        ].map(([label, list]) => (
          <div key={label as string}>
            <div className="mb-1 font-mono text-xs font-semibold text-zinc-500">{label as string}</div>
            <div className="flex flex-wrap gap-1">
              {(list as string[]).map((c, i) => (
                <span key={i} className={`rounded px-2 py-0.5 font-mono text-xs ${String(label).startsWith('Result') ? 'bg-accent-100 text-accent-900 dark:bg-accent-900/50 dark:text-accent-100' : 'bg-zinc-100 dark:bg-zinc-800'}`}>
                  {c}
                </span>
              ))}
              {(list as string[]).length === 0 && <span className="text-xs text-zinc-400">(empty)</span>}
            </div>
          </div>
        ))}
      </div>
    </WidgetFrame>
  );
}
