import { useMemo, useState } from 'react';
import { CodeBlockLines } from './CodeLines';
import { Seg, WidgetFrame } from './WidgetFrame';

type Row = { id: number; day: string; region: string; amount: number };
const DATA: Row[] = [
  { id: 1, day: '12-01', region: 'North', amount: 120 },
  { id: 2, day: '12-01', region: 'South', amount: 80 },
  { id: 3, day: '12-02', region: 'North', amount: 90 },
  { id: 4, day: '12-02', region: 'South', amount: 150 },
  { id: 5, day: '12-03', region: 'North', amount: 60 },
  { id: 6, day: '12-03', region: 'North', amount: 40 },
  { id: 7, day: '12-04', region: 'South', amount: 70 },
  { id: 8, day: '12-05', region: 'North', amount: 110 },
  { id: 9, day: '12-05', region: 'South', amount: 30 },
];

type Fn = 'SUM' | 'AVG' | 'COUNT' | 'MAX' | 'ROW_NUMBER' | 'RANK';
type Frame = 'default' | 'rows2' | 'centered' | 'all' | 'none';
const FRAMES: { value: Frame; label: string; sql: string }[] = [
  { value: 'none', label: 'no ORDER BY', sql: '' },
  { value: 'default', label: 'ORDER BY (default frame)', sql: '' },
  { value: 'rows2', label: 'ROWS 2 PRECEDING', sql: 'ROWS BETWEEN 2 PRECEDING AND CURRENT ROW' },
  { value: 'centered', label: 'ROWS ±1', sql: 'ROWS BETWEEN 1 PRECEDING AND 1 FOLLOWING' },
  { value: 'all', label: 'UNBOUNDED both', sql: 'ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING' },
];
const RANKING = new Set<Fn>(['ROW_NUMBER', 'RANK']);

export default function WindowFrame() {
  const [fn, setFn] = useState<Fn>('SUM');
  const [partition, setPartition] = useState(false);
  const [frame, setFrame] = useState<Frame>('default');
  const [current, setCurrent] = useState(4);
  const ranking = RANKING.has(fn);
  const effFrame: Frame = ranking && frame === 'none' ? 'default' : frame;

  // Display order: by partition (if any), then day, then id — the order the window "sees" rows.
  const rows = useMemo(() => [...DATA].sort((a, b) => (partition ? a.region.localeCompare(b.region) : 0) || a.day.localeCompare(b.day) || a.id - b.id), [partition]);

  const frameOf = (i: number): number[] => {
    const part = rows.map((r, k) => ({ r, k })).filter(({ r }) => !partition || r.region === rows[i].region);
    const pos = part.findIndex(({ k }) => k === i);
    const idx = part.map(({ k }) => k);
    switch (effFrame) {
      case 'none':
      case 'all':
        return idx;
      case 'default':
        return part.filter(({ r }) => r.day <= rows[i].day).map(({ k }) => k); // RANGE: includes peers (same day)
      case 'rows2':
        return idx.slice(Math.max(0, pos - 2), pos + 1);
      case 'centered':
        return idx.slice(Math.max(0, pos - 1), pos + 2);
    }
  };

  const valueOf = (i: number): number => {
    const part = rows.map((r, k) => ({ r, k })).filter(({ r }) => !partition || r.region === rows[i].region);
    if (fn === 'ROW_NUMBER') return part.findIndex(({ k }) => k === i) + 1;
    if (fn === 'RANK') return part.filter(({ r }) => r.day < rows[i].day).length + 1;
    const vals = frameOf(i).map((k) => rows[k].amount);
    if (fn === 'COUNT') return vals.length;
    if (fn === 'MAX') return Math.max(...vals);
    const sum = vals.reduce((a, b) => a + b, 0);
    return fn === 'SUM' ? sum : Math.round((sum / vals.length) * 100) / 100;
  };

  const inPartition = (i: number) => !partition || rows[i].region === rows[current].region;
  const frameSet = new Set(ranking ? [] : frameOf(current));
  const f = FRAMES.find((x) => x.value === effFrame)!;
  const over = [partition ? 'PARTITION BY region' : '', effFrame !== 'none' ? 'ORDER BY day' : '', ranking ? '' : f.sql].filter(Boolean).join(' ');
  const call = ranking ? `${fn}()` : fn === 'COUNT' ? 'COUNT(*)' : `${fn}(amount)`;

  return (
    <WidgetFrame title="Window frame explorer" subtitle="Click any row to make it the current row">
      <div className="flex flex-wrap items-center gap-2">
        <Seg label="Function" value={fn} options={['SUM', 'AVG', 'COUNT', 'MAX', 'ROW_NUMBER', 'RANK'] as const} onChange={setFn} />
        <label className="flex items-center gap-1.5 text-sm">
          <input type="checkbox" checked={partition} onChange={(e) => setPartition(e.target.checked)} /> PARTITION BY region
        </label>
      </div>
      {!ranking && (
        <div className="mt-2">
          <Seg label="Frame" value={frame} options={FRAMES.map(({ value, label }) => ({ value, label }))} onChange={setFrame} />
        </div>
      )}
      <div className="mt-3">
        <CodeBlockLines lines={[{ text: `SELECT id, day, region, amount,` }, { text: `       ${call} OVER (${over}) AS result`, active: true }, { text: 'FROM sales;' }]} />
      </div>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full border-collapse font-mono text-[12.5px]">
          <thead>
            <tr className="bg-zinc-100 dark:bg-zinc-800">
              {['id', 'day', 'region', 'amount', 'result'].map((c) => (
                <th key={c} className="px-2 py-1 text-left">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const isCur = i === current;
              const inFrame = frameSet.has(i);
              const cls = isCur
                ? 'bg-amber-300/80 dark:bg-amber-700/70 font-bold'
                : inFrame
                  ? 'bg-accent-200/80 dark:bg-accent-800/60'
                  : inPartition(i)
                    ? 'bg-zinc-50 dark:bg-zinc-900'
                    : 'opacity-35';
              return (
                <tr key={r.id} onClick={() => setCurrent(i)} className={`cursor-pointer border-t border-zinc-200 transition-colors dark:border-zinc-700 ${cls}`}>
                  <td className="px-2 py-1">{r.id}</td>
                  <td className="px-2 py-1">{r.day}</td>
                  <td className="px-2 py-1">{r.region}</td>
                  <td className="px-2 py-1 text-right">{r.amount}</td>
                  <td className="px-2 py-1 text-right text-sky-700 dark:text-sky-300">{valueOf(i)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-2 flex flex-wrap gap-3 text-xs text-zinc-500">
        <span>
          <span className="inline-block size-3 rounded bg-amber-300 align-middle" /> current row
        </span>
        {!ranking && (
          <span>
            <span className="inline-block size-3 rounded bg-accent-200 align-middle" /> rows in the frame
          </span>
        )}
        {partition && <span>Faded rows are in a different partition — invisible to this row's window.</span>}
      </div>
      <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
        {effFrame === 'default' && !ranking &&
          'With ORDER BY and no explicit frame, SQL uses RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW — and RANGE includes peers. Click row 5 or 6 (both on 12-03): they get the same running total because they tie on day.'}
        {effFrame === 'none' && !ranking && 'Without ORDER BY the frame is the entire partition, so every row gets the same value.'}
        {effFrame === 'rows2' && 'ROWS counts physical rows: the current row plus the two before it — a 3-row moving window.'}
        {effFrame === 'centered' && 'A centred window: one row before, the current row and one row after.'}
        {effFrame === 'all' && 'The whole partition regardless of position — equivalent to no ORDER BY for aggregates.'}
        {ranking && 'Ranking functions ignore the frame; they only care about ORDER BY. RANK gives tied days the same rank and skips numbers; ROW_NUMBER never ties.'}
      </p>
    </WidgetFrame>
  );
}
