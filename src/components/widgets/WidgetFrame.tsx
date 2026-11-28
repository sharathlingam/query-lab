import type { ReactNode } from 'react';

export function WidgetFrame({ title, subtitle, children, controls }: { title: string; subtitle?: string; children: ReactNode; controls?: ReactNode }) {
  return (
    <figure className="my-6 overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900/40" data-testid="widget">
      <figcaption className="flex flex-wrap items-center gap-2 border-b border-zinc-200 bg-gradient-to-r from-accent-50 to-transparent px-4 py-2.5 dark:border-zinc-800 dark:from-accent-950/30">
        <span className="rounded bg-accent-700 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">Interactive</span>
        <span className="font-semibold text-zinc-900 dark:text-white">{title}</span>
        {subtitle && <span className="text-sm text-zinc-500">{subtitle}</span>}
        {controls && <div className="ml-auto flex flex-wrap items-center gap-1">{controls}</div>}
      </figcaption>
      <div className="p-4 text-[14.5px] leading-relaxed">{children}</div>
    </figure>
  );
}

export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: readonly (T | { value: T; label: string })[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap overflow-hidden rounded-lg border border-zinc-300 dark:border-zinc-700">
      {options.map((o) => {
        const v = typeof o === 'string' ? o : o.value;
        const l = typeof o === 'string' ? o : o.label;
        return (
          <button
            key={v}
            role="radio"
            aria-checked={v === value}
            onClick={() => onChange(v)}
            className={`border-r border-zinc-300 px-2.5 py-1 font-mono text-xs last:border-r-0 dark:border-zinc-700 ${
              v === value ? 'bg-accent-700 text-white' : 'bg-white text-zinc-700 hover:bg-zinc-50 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
            }`}
          >
            {l}
          </button>
        );
      })}
    </div>
  );
}

export type Cell = string | number | null;

export function MiniTable({
  columns,
  rows,
  rowClass,
  cellClass,
  onRowEnter,
  onRowLeave,
  onRowClick,
  caption,
}: {
  columns: string[];
  rows: Cell[][];
  rowClass?: (i: number) => string;
  cellClass?: (i: number, j: number) => string;
  onRowEnter?: (i: number) => void;
  onRowLeave?: () => void;
  onRowClick?: (i: number) => void;
  caption?: string;
}) {
  return (
    <div className="overflow-x-auto scrollbar-thin">
      {caption && <div className="mb-1 font-mono text-xs font-semibold text-zinc-500">{caption}</div>}
      <table className="w-full border-collapse overflow-hidden rounded-md border border-zinc-200 font-mono text-[12px] dark:border-zinc-700">
        <thead>
          <tr className="bg-zinc-100 dark:bg-zinc-800">
            {columns.map((c) => (
              <th key={c} className="whitespace-nowrap px-2 py-1 text-left font-semibold">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr
              key={i}
              className={`border-t border-zinc-200 transition-colors duration-300 dark:border-zinc-700 ${rowClass?.(i) ?? ''} ${onRowClick ? 'cursor-pointer' : ''}`}
              onMouseEnter={() => onRowEnter?.(i)}
              onMouseLeave={() => onRowLeave?.()}
              onClick={() => onRowClick?.(i)}
            >
              {r.map((v, j) => (
                <td key={j} className={`whitespace-nowrap px-2 py-1 ${v === null ? 'italic text-zinc-400' : ''} ${cellClass?.(i, j) ?? ''}`}>
                  {v === null ? 'NULL' : String(v)}
                </td>
              ))}
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={columns.length} className="px-2 py-2 text-center font-sans text-zinc-400">
                (no rows)
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export function StepControls({ step, max, setStep, playing, setPlaying }: { step: number; max: number; setStep: (n: number) => void; playing?: boolean; setPlaying?: (p: boolean) => void }) {
  const btn = 'rounded-md border border-zinc-300 px-2.5 py-1 text-xs font-medium hover:bg-zinc-50 disabled:opacity-40 dark:border-zinc-700 dark:hover:bg-zinc-800';
  return (
    <div className="flex items-center gap-1">
      <button className={btn} onClick={() => setStep(0)} disabled={step === 0}>
        ⏮
      </button>
      <button className={btn} onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0} aria-label="Previous step">
        ◀ Prev
      </button>
      {setPlaying && (
        <button className={btn} onClick={() => setPlaying(!playing)} aria-label={playing ? 'Pause' : 'Play'}>
          {playing ? '❚❚' : '▶ Play'}
        </button>
      )}
      <button className={`${btn} bg-accent-700 text-white hover:bg-accent-800 dark:bg-accent-600`} onClick={() => setStep(Math.min(max, step + 1))} disabled={step === max} aria-label="Next step">
        Next ▶
      </button>
    </div>
  );
}
