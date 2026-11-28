import { AlertTriangle, Lightbulb } from 'lucide-react';
import type { ErrorHelp } from '../../engine/types';
import { InlineMd } from '../markdown/InlineMd';

export function ErrorHelpView({ error, help, failedSql }: { error: string; help: ErrorHelp; failedSql?: string }) {
  return (
    <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm dark:border-rose-900/60 dark:bg-rose-950/30" data-testid="sql-error">
      <div className="flex items-start gap-2">
        <AlertTriangle size={16} className="mt-0.5 shrink-0 text-rose-600 dark:text-rose-400" />
        <div className="min-w-0 space-y-1.5">
          <div className="font-semibold text-rose-800 dark:text-rose-300">
            <InlineMd text={help.title} />
          </div>
          <code className="block break-words rounded bg-rose-100/70 px-2 py-1 font-mono text-xs text-rose-900 dark:bg-rose-900/30 dark:text-rose-200">{error}</code>
          {failedSql && (
            <div className="text-xs text-rose-700/80 dark:text-rose-300/70">
              In statement: <code className="font-mono">{failedSql.length > 160 ? failedSql.slice(0, 160) + '…' : failedSql}</code>
            </div>
          )}
          <p className="text-zinc-700 dark:text-zinc-300">
            <InlineMd text={help.explanation} />
          </p>
          {help.suggestions.length > 0 && (
            <ul className="space-y-1">
              {help.suggestions.map((s, i) => (
                <li key={i} className="flex gap-1.5 text-zinc-700 dark:text-zinc-300">
                  <Lightbulb size={14} className="mt-0.5 shrink-0 text-amber-500" />
                  <span>
                    <InlineMd text={s} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
