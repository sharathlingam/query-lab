import { useState } from 'react';
import { CodeBlockLines } from './CodeLines';
import { MiniTable, Seg, WidgetFrame } from './WidgetFrame';

const ORDERS = [
  { customer: 'Ava', total: 30 },
  { customer: 'Liam', total: 12 },
  { customer: 'Ava', total: 45 },
  { customer: 'Zoe', total: 8 },
  { customer: 'Liam', total: 20 },
  { customer: 'Ava', total: 15 },
  { customer: 'Zoe', total: null as number | null },
  { customer: 'Liam', total: 40 },
];
type Agg = 'COUNT(*)' | 'COUNT(total)' | 'SUM' | 'AVG' | 'MIN' | 'MAX';
const COLORS: Record<string, string> = {
  Ava: 'bg-sky-50 dark:bg-sky-950/40',
  Liam: 'bg-violet-50 dark:bg-violet-950/40',
  Zoe: 'bg-emerald-50 dark:bg-emerald-950/40',
};
const DOT: Record<string, string> = { Ava: 'bg-sky-500', Liam: 'bg-violet-500', Zoe: 'bg-emerald-500' };

function aggregate(agg: Agg, vals: (number | null)[]): number | null {
  const nn = vals.filter((v): v is number => v !== null);
  switch (agg) {
    case 'COUNT(*)':
      return vals.length;
    case 'COUNT(total)':
      return nn.length;
    case 'SUM':
      return nn.length ? nn.reduce((a, b) => a + b, 0) : null;
    case 'AVG':
      return nn.length ? Math.round((nn.reduce((a, b) => a + b, 0) / nn.length) * 100) / 100 : null;
    case 'MIN':
      return nn.length ? Math.min(...nn) : null;
    case 'MAX':
      return nn.length ? Math.max(...nn) : null;
  }
}

export default function GroupBy() {
  const [grouped, setGrouped] = useState(false);
  const [agg, setAgg] = useState<Agg>('SUM');
  const [having, setHaving] = useState(false);
  const expr = agg.startsWith('COUNT') ? agg : `${agg}(total)`;
  const customers = ['Ava', 'Liam', 'Zoe'];
  const groups = customers.map((c) => {
    const vals = ORDERS.filter((o) => o.customer === c).map((o) => o.total);
    return { c, vals, value: aggregate(agg, vals) };
  });
  const kept = groups.filter((g) => !having || (g.value ?? 0) > 50);

  return (
    <WidgetFrame
      title="GROUP BY, step by step"
      controls={<Seg label="Aggregate" value={agg} options={['COUNT(*)', 'COUNT(total)', 'SUM', 'AVG', 'MIN', 'MAX'] as const} onChange={setAgg} />}
    >
      <CodeBlockLines
        lines={[
          { text: `SELECT customer, ${expr} AS result` },
          { text: 'FROM orders' },
          { text: 'GROUP BY customer', active: grouped },
          ...(having ? [{ text: `HAVING ${expr} > 50`, active: grouped }] : []),
        ]}
      />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button onClick={() => setGrouped(!grouped)} className="rounded-md bg-accent-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-accent-800" data-testid="groupby-toggle">
          {grouped ? '↺ Show raw rows' : 'Group the rows ▶'}
        </button>
        <label className="flex items-center gap-1.5 text-sm">
          <input type="checkbox" checked={having} onChange={(e) => setHaving(e.target.checked)} /> add <code className="font-mono text-xs">HAVING … &gt; 50</code>
        </label>
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <MiniTable
          caption="orders"
          columns={['customer', 'total']}
          rows={(grouped ? [...ORDERS].sort((a, b) => a.customer.localeCompare(b.customer)) : ORDERS).map((o) => [o.customer, o.total])}
          rowClass={(i) => COLORS[(grouped ? [...ORDERS].sort((a, b) => a.customer.localeCompare(b.customer)) : ORDERS)[i].customer]}
        />
        <div className={`transition-opacity duration-500 ${grouped ? 'opacity-100' : 'opacity-30'}`}>
          <div className="mb-1 font-mono text-xs font-semibold text-zinc-500">result</div>
          <div className="space-y-2">
            {groups.map((g) => {
              const out = having && !kept.includes(g);
              return (
                <div key={g.c} className={`flex items-center gap-3 rounded-md border border-zinc-200 p-2 dark:border-zinc-700 ${COLORS[g.c]} ${out ? 'line-through opacity-40' : ''}`}>
                  <span className={`size-2.5 rounded-full ${DOT[g.c]}`} />
                  <span className="w-12 font-mono text-sm font-semibold">{g.c}</span>
                  <span className="flex-1 truncate font-mono text-[11px] text-zinc-500">
                    {expr.replace('total', '')}[{g.vals.map((v) => (v === null ? 'NULL' : v)).join(', ')}]
                  </span>
                  <span className="font-mono text-sm font-bold">{g.value === null ? 'NULL' : g.value}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
        {agg === 'COUNT(total)' || agg === 'AVG' || agg === 'SUM'
          ? "Notice Zoe's NULL total: COUNT(total), SUM and AVG skip NULLs, while COUNT(*) counts every row."
          : 'Each group of rows collapses into exactly one output row. Only grouped columns and aggregates can appear in SELECT.'}
      </p>
    </WidgetFrame>
  );
}
