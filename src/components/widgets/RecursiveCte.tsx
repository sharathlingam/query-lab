import { CodeBlockLines } from './CodeLines';
import { MiniTable, StepControls, WidgetFrame } from './WidgetFrame';
import { usePlayer } from './usePlayer';

const EMP = [
  { id: 1, name: 'Helena', manager_id: null as number | null },
  { id: 2, name: 'Martin', manager_id: 1 },
  { id: 3, name: 'Yuki', manager_id: 1 },
  { id: 5, name: 'Aisha', manager_id: 2 },
  { id: 7, name: 'Lina', manager_id: 3 },
  { id: 9, name: 'Carmen', manager_id: 5 },
  { id: 13, name: 'Olivia', manager_id: 7 },
];
type Row = { id: number; name: string; depth: number; path: string };

// Precompute iterations exactly as SQLite does: each round joins employees to the previous round's rows.
const ITER: Row[][] = [];
let frontier: Row[] = EMP.filter((e) => e.manager_id === null).map((e) => ({ id: e.id, name: e.name, depth: 0, path: e.name }));
while (frontier.length) {
  ITER.push(frontier);
  frontier = frontier.flatMap((p) => EMP.filter((e) => e.manager_id === p.id).map((e) => ({ id: e.id, name: e.name, depth: p.depth + 1, path: `${p.path} > ${e.name}` })));
}
const STEPS = ITER.length + 1; // last step: empty iteration → stop

const SQL = [
  { text: 'WITH RECURSIVE chain(id, name, depth, path) AS (', part: '' },
  { text: "  SELECT id, name, 0, name FROM employees", part: 'anchor' },
  { text: '  WHERE manager_id IS NULL                -- anchor', part: 'anchor' },
  { text: '  UNION ALL', part: '' },
  { text: "  SELECT e.id, e.name, c.depth + 1, c.path || ' > ' || e.name", part: 'rec' },
  { text: '  FROM employees e', part: 'rec' },
  { text: '  JOIN chain c ON e.manager_id = c.id     -- recursive step', part: 'rec' },
  { text: ')', part: '' },
  { text: 'SELECT * FROM chain;', part: 'final' },
];

export default function RecursiveCte() {
  const p = usePlayer(STEPS - 1, 1800);
  const done = p.step >= ITER.length;
  const working = done ? [] : ITER[p.step];
  const acc = ITER.slice(0, Math.min(p.step + 1, ITER.length)).flat();
  const phase = p.step === 0 ? 'anchor' : done ? 'final' : 'rec';

  return (
    <WidgetFrame title="Recursive CTE, one iteration at a time" controls={<StepControls max={STEPS - 1} {...p} />}>
      <div className="grid gap-4 lg:grid-cols-2">
        <div>
          <CodeBlockLines lines={SQL.map((l) => ({ text: l.text, active: l.part === phase }))} />
          <div className="mt-3 rounded-lg bg-zinc-50 p-3 text-sm dark:bg-zinc-900">
            {p.step === 0 && (
              <>
                <strong>Iteration 0 — anchor.</strong> The anchor query runs once and finds the CEO (no manager). These rows become the first <em>working table</em>.
              </>
            )}
            {p.step > 0 && !done && (
              <>
                <strong>Iteration {p.step} — recursive step.</strong> The recursive query joins <code>employees</code> to <em>only the rows produced in the previous iteration</em>, finding their direct reports at depth {p.step}.
              </>
            )}
            {done && (
              <>
                <strong>Iteration {ITER.length} — no new rows.</strong> Nobody reports to the last people found, so the recursive step returns an empty set and the recursion stops. All rows produced along the way form the CTE's result.
              </>
            )}
          </div>
        </div>
        <div className="space-y-3">
          <MiniTable caption={`working table (iteration ${p.step})`} columns={['id', 'name', 'depth']} rows={working.map((r) => [r.id, r.name, r.depth])} rowClass={() => 'bg-amber-100 dark:bg-amber-900/40'} />
          <MiniTable caption={`accumulated result (${acc.length} rows)`} columns={['id', 'name', 'depth', 'path']} rows={acc.map((r) => [r.id, r.name, r.depth, r.path])} rowClass={(i) => (working.includes(acc[i]) ? 'bg-accent-50 dark:bg-accent-950/40' : '')} />
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-end gap-6" aria-hidden>
        {ITER.map((level, d) => (
          <div key={d} className={`transition-opacity duration-500 ${d <= p.step ? 'opacity-100' : 'opacity-20'}`}>
            <div className="mb-1 text-[11px] text-zinc-400">depth {d}</div>
            <div className="flex gap-1">
              {level.map((r) => (
                <span key={r.id} className={`rounded-md px-2 py-1 text-xs font-medium ${d === p.step ? 'bg-amber-400 text-amber-950' : 'bg-accent-100 text-accent-900 dark:bg-accent-900/50 dark:text-accent-100'}`}>
                  {r.name}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </WidgetFrame>
  );
}
