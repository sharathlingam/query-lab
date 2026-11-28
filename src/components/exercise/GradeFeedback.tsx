import { CheckCircle2, XCircle } from 'lucide-react';
import type { GradeResult } from '../../engine/types';
import { ErrorHelpView } from '../sql/ErrorHelpView';
import { ResultTable } from '../sql/ResultTable';
import { InlineMd } from '../markdown/InlineMd';
import { Markdown } from '../markdown/Markdown';

export function GradeFeedback({ result, explanation }: { result: GradeResult; explanation?: string }) {
  if (result.passed) {
    return (
      <div className="animate-pop rounded-lg border border-emerald-200 bg-emerald-50 p-3 dark:border-emerald-900/60 dark:bg-emerald-950/30" data-testid="grade-pass">
        <div className="flex items-center gap-2 font-semibold text-emerald-800 dark:text-emerald-300">
          <CheckCircle2 size={18} /> {result.summary}
        </div>
        {explanation && (
          <div className="mt-2 text-sm">
            <Markdown source={explanation} compact />
          </div>
        )}
      </div>
    );
  }
  const err = result.learner.error;
  const cmp = result.comparison;
  return (
    <div className="animate-pop space-y-3" data-testid="grade-fail">
      {err && result.errorHelp ? (
        <ErrorHelpView error={err} help={result.errorHelp} failedSql={result.learner.failedSql} />
      ) : (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm dark:border-amber-900/60 dark:bg-amber-950/30">
          <div className="flex items-center gap-2 font-semibold text-amber-800 dark:text-amber-300">
            <XCircle size={17} /> <InlineMd text={result.summary} />
          </div>
          {result.details.map((d, i) => (
            <p key={i} className={`mt-1 text-zinc-700 dark:text-zinc-300 ${/^(SELECT|INSERT|UPDATE|DELETE|PRAGMA|Checked with)/i.test(d) ? 'font-mono text-xs' : ''}`}>
              <InlineMd text={d} />
            </p>
          ))}
        </div>
      )}
      {cmp && cmp.missing.length > 0 && result.expected && (
        <div>
          <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-400">Expected rows missing from your result</div>
          <ResultTable columns={result.expected.columns} rows={cmp.missing} tone="missing" maxHeight="180px" />
        </div>
      )}
      {cmp && cmp.extra.length > 0 && result.learnerResult && (
        <div>
          <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-rose-700 dark:text-rose-400">Rows in your result that shouldn't be there</div>
          <ResultTable columns={result.learnerResult.columns} rows={cmp.extra} tone="extra" maxHeight="180px" />
        </div>
      )}
    </div>
  );
}
