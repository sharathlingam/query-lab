import type { SqlValue } from '../../engine/types';

export function formatCell(v: SqlValue): string {
  if (v === null) return 'NULL';
  if (v instanceof Uint8Array) return `<blob ${v.length} bytes>`;
  return String(v);
}

interface Props {
  columns: string[];
  rows: SqlValue[][];
  rowCount?: number;
  maxHeight?: string;
  /** Row indexes to tint (e.g. rows that are wrong). */
  tone?: 'default' | 'missing' | 'extra';
  caption?: string;
}

const toneCls = {
  default: '',
  missing: 'bg-amber-50 dark:bg-amber-950/30',
  extra: 'bg-rose-50 dark:bg-rose-950/30',
};

export function ResultTable({ columns, rows, rowCount, maxHeight = '320px', tone = 'default', caption }: Props) {
  const total = rowCount ?? rows.length;
  return (
    <div className="overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-800">
      <div className="overflow-auto scrollbar-thin" style={{ maxHeight }}>
        <table className="w-full border-collapse text-left font-mono text-[12.5px]" data-testid="result-table">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead className="sticky top-0 z-10 bg-zinc-50 dark:bg-zinc-900">
            <tr>
              <th className="w-10 border-b border-zinc-200 px-2 py-1.5 text-right font-normal text-zinc-400 dark:border-zinc-800">#</th>
              {columns.map((c, i) => (
                <th key={i} className="whitespace-nowrap border-b border-zinc-200 px-3 py-1.5 font-semibold text-zinc-700 dark:border-zinc-800 dark:text-zinc-300">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className={`${toneCls[tone]} border-b border-zinc-100 last:border-0 hover:bg-zinc-50 dark:border-zinc-800/60 dark:hover:bg-zinc-900/60`}>
                <td className="px-2 py-1 text-right text-zinc-400 tabular-nums">{i + 1}</td>
                {r.map((v, j) => (
                  <td
                    key={j}
                    className={`max-w-[28rem] truncate whitespace-nowrap px-3 py-1 ${
                      v === null ? 'italic text-zinc-400' : typeof v === 'number' ? 'text-right tabular-nums text-sky-700 dark:text-sky-300' : ''
                    }`}
                    title={formatCell(v)}
                  >
                    {formatCell(v)}
                  </td>
                ))}
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={columns.length + 1} className="px-3 py-4 text-center font-sans text-zinc-500">
                  No rows returned.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {total > 0 && (
        <div className="border-t border-zinc-200 bg-zinc-50 px-3 py-1 text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900">
          {total} row{total === 1 ? '' : 's'}
          {total > rows.length && ` (showing first ${rows.length})`}
        </div>
      )}
    </div>
  );
}
