import { useState } from 'react';
import { Seg, WidgetFrame } from './WidgetFrame';

type TV = 'TRUE' | 'FALSE' | 'NULL';
const VALS: TV[] = ['TRUE', 'FALSE', 'NULL'];

const and = (a: TV, b: TV): TV => (a === 'FALSE' || b === 'FALSE' ? 'FALSE' : a === 'TRUE' && b === 'TRUE' ? 'TRUE' : 'NULL');
const or = (a: TV, b: TV): TV => (a === 'TRUE' || b === 'TRUE' ? 'TRUE' : a === 'FALSE' && b === 'FALSE' ? 'FALSE' : 'NULL');
const not = (a: TV): TV => (a === 'TRUE' ? 'FALSE' : a === 'FALSE' ? 'TRUE' : 'NULL');

const tone = (v: TV) =>
  v === 'TRUE'
    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
    : v === 'FALSE'
      ? 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300'
      : 'bg-zinc-200 text-zinc-600 italic dark:bg-zinc-700 dark:text-zinc-300';

function Pill({ v }: { v: TV }) {
  return <span className={`inline-block min-w-14 rounded px-1.5 py-0.5 text-center font-mono text-xs font-semibold ${tone(v)}`}>{v}</span>;
}

function Truth({ op, fn, a, b }: { op: string; fn: (a: TV, b: TV) => TV; a: TV; b: TV }) {
  return (
    <table className="border-collapse font-mono text-xs">
      <thead>
        <tr>
          <th className="px-2 py-1 text-zinc-500">{op}</th>
          {VALS.map((v) => (
            <th key={v} className="px-1 py-1">
              <Pill v={v} />
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {VALS.map((r) => (
          <tr key={r}>
            <th className="px-1 py-1">
              <Pill v={r} />
            </th>
            {VALS.map((c) => (
              <td key={c} className={`px-1 py-1 text-center ${r === a && c === b ? 'rounded ring-2 ring-amber-400' : ''}`}>
                <Pill v={fn(r, c)} />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const COMPARISONS: [string, TV, string][] = [
  ['NULL = NULL', 'NULL', 'Two unknowns are not known to be equal.'],
  ['NULL <> 5', 'NULL', 'Unknown compared with anything is unknown.'],
  ['NULL IS NULL', 'TRUE', 'IS asks "is it missing?" — always TRUE or FALSE.'],
  ['5 IS NOT NULL', 'TRUE', 'The safe way to test for presence.'],
  ['3 IN (1, 3, NULL)', 'TRUE', 'A match was found, so the NULL does not matter.'],
  ['4 IN (1, 3, NULL)', 'NULL', 'No match, but 4 = NULL is unknown — so the answer is unknown.'],
  ['4 NOT IN (1, 3, NULL)', 'NULL', 'The classic trap: NOT IN with a NULL in the list never returns TRUE.'],
  ['NULL + 10', 'NULL', 'Arithmetic with an unknown is unknown (shown here as NULL).'],
];

export default function NullLogic() {
  const [a, setA] = useState<TV>('TRUE');
  const [b, setB] = useState<TV>('NULL');
  return (
    <WidgetFrame title="Three-valued logic" subtitle="TRUE, FALSE — and NULL (unknown)">
      <div className="flex flex-wrap items-center gap-3">
        <span className="font-mono text-sm">a =</span> <Seg label="a" value={a} options={VALS} onChange={setA} />
        <span className="font-mono text-sm">b =</span> <Seg label="b" value={b} options={VALS} onChange={setB} />
      </div>
      <div className="mt-3 grid gap-2 font-mono text-sm sm:grid-cols-3">
        <div>
          a AND b → <Pill v={and(a, b)} />
        </div>
        <div>
          a OR b → <Pill v={or(a, b)} />
        </div>
        <div>
          NOT a → <Pill v={not(a)} />
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-6">
        <Truth op="AND" fn={and} a={a} b={b} />
        <Truth op="OR" fn={or} a={a} b={b} />
      </div>
      <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm dark:bg-amber-950/30">
        <strong>WHERE keeps a row only when its condition is TRUE.</strong> FALSE and NULL are both thrown away — which is why <code>WHERE phone = NULL</code> returns nothing.
      </p>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-sm">
          <tbody>
            {COMPARISONS.map(([expr, v, why]) => (
              <tr key={expr} className="border-t border-zinc-200 dark:border-zinc-800">
                <td className="whitespace-nowrap py-1.5 pr-3 font-mono text-xs">{expr}</td>
                <td className="py-1.5 pr-3">
                  <Pill v={v} />
                </td>
                <td className="py-1.5 text-zinc-600 dark:text-zinc-400">{why}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </WidgetFrame>
  );
}
