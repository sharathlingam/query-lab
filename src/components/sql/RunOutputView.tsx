import { CheckCircle2 } from 'lucide-react';
import { lastResultOf } from './results';
import { explainError } from '../../engine/explainError';
import type { RunOutput, SchemaInfo } from '../../engine/types';
import { ErrorHelpView } from './ErrorHelpView';
import { ResultTable } from './ResultTable';

function verb(sql: string): string {
  const m = sql.replace(/^\s*(--[^\n]*\n|\s)*/g, '').match(/^(WITH\b[\s\S]*?\)\s*)?(\w+)(\s+\w+)?/i);
  const word = (m?.[2] ?? 'statement').toUpperCase();
  const second = (m?.[3] ?? '').trim().toUpperCase();
  return ['CREATE', 'DROP', 'ALTER'].includes(word) ? `${word} ${second}` : word;
}

export function RunOutputView({ out, schema, sql, maxHeight }: { out: RunOutput; schema?: SchemaInfo; sql: string; maxHeight?: string }) {
  const last = lastResultOf(out);
  const messages = out.statements
    .filter((s) => s !== last)
    .map((s) => {
      const v = verb(s.sql);
      if (s.isQuery) return `${v}: ${s.rowCount} row(s)`;
      if (['INSERT', 'UPDATE', 'DELETE', 'REPLACE'].includes(v)) return `${v}: ${s.rowsModified} row(s) affected`;
      return `${v} ✓`;
    });

  return (
    <div className="space-y-2" data-testid="run-output">
      {messages.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {messages.map((m, i) => (
            <span key={i} className="inline-flex items-center gap-1 rounded-md bg-zinc-100 px-2 py-0.5 font-mono text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
              <CheckCircle2 size={12} className="text-accent-600" /> {m}
            </span>
          ))}
        </div>
      )}
      {!out.ok && out.error && <ErrorHelpView error={out.error} failedSql={out.failedSql} help={explainError(out.error, schema, sql)} />}
      {last && <ResultTable columns={last.columns} rows={last.rows} rowCount={last.rowCount} maxHeight={maxHeight} />}
      {out.ok && !last && out.statements.length > 0 && messages.length === 0 && (
        <div className="text-sm text-zinc-500">Done.</div>
      )}
      {out.ok && <div className="text-right text-[11px] text-zinc-400">{out.ms.toFixed(1)} ms</div>}
    </div>
  );
}
