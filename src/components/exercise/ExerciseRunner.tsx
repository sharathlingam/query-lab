import { CheckCircle2, Eye, EyeOff, Lightbulb, Play, RotateCcw, Send, Wand2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { sqlClient, TimeoutError } from '../../engine/client';
import type { GradeResult, ResultSet } from '../../engine/types';
import type { Exercise } from '../../content/types';
import { useProgress } from '../../store/progress';
import { Markdown } from '../markdown/Markdown';
import { Button, modKey } from '../sql/Button';
import { formatSql } from '../sql/format';
import { ResultTable } from '../sql/ResultTable';
import { RunOutputView } from '../sql/RunOutputView';
import { SchemaExplorer } from '../sql/SchemaExplorer';
import { SqlEditor } from '../sql/SqlEditor';
import { useSqlSession } from '../sql/useSqlSession';
import { GradeFeedback } from './GradeFeedback';

const difficultyCls = {
  easy: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
  medium: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
  hard: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300',
};

export function DifficultyBadge({ level }: { level: Exercise['difficulty'] }) {
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${difficultyCls[level]}`}>{level}</span>;
}

function ExpectedPreview({ exercise }: { exercise: Exercise }) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<ResultSet | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (!open || data) return;
    sqlClient.expected(exercise.dataset, exercise.solution, exercise.setup).then(setData, (e: Error) => setErr(e.message));
  }, [open, data, exercise]);
  if (exercise.check.kind !== 'result') return null;
  return (
    <div>
      <button onClick={() => setOpen(!open)} className="inline-flex items-center gap-1.5 text-sm text-accent-700 hover:underline dark:text-accent-400">
        {open ? <EyeOff size={14} /> : <Eye size={14} />} {open ? 'Hide' : 'Show'} expected output
      </button>
      {open && (
        <div className="mt-2">
          {err && <div className="text-sm text-rose-600">{err}</div>}
          {data && <ResultTable columns={data.columns} rows={data.rows.slice(0, 8)} rowCount={data.rows.length} maxHeight="240px" />}
          {data && data.rows.length > 8 && <div className="mt-1 text-xs text-zinc-500">First 8 of {data.rows.length} expected rows shown.</div>}
        </div>
      )}
    </div>
  );
}

export function Hints({ exercise, onReveal }: { exercise: Exercise; onReveal: (sql: string) => void }) {
  const [shown, setShown] = useState(0);
  const [solution, setSolution] = useState(false);
  return (
    <div className="space-y-2">
      {exercise.hints.slice(0, shown).map((h, i) => (
        <div key={i} className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50/70 p-2.5 text-sm dark:border-amber-900/50 dark:bg-amber-950/20" data-testid="hint">
          <Lightbulb size={15} className="mt-0.5 shrink-0 text-amber-500" />
          <div className="min-w-0">
            <span className="mr-1 font-semibold text-amber-800 dark:text-amber-300">Hint {i + 1}:</span>
            <Markdown source={h} compact inline />
          </div>
        </div>
      ))}
      {solution && (
        <div className="rounded-lg border border-zinc-200 p-2.5 dark:border-zinc-800">
          <div className="mb-1 flex items-center justify-between text-sm font-semibold">
            Reference solution
            <Button variant="ghost" onClick={() => onReveal(exercise.solution)} className="!px-2 !py-0.5 text-xs">
              Copy into editor
            </Button>
          </div>
          <Markdown source={'```sql\n' + exercise.solution.trim() + '\n```'} compact />
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {shown < exercise.hints.length && (
          <Button variant="ghost" onClick={() => setShown(shown + 1)} icon={<Lightbulb size={14} />} className="text-amber-700 dark:text-amber-400">
            {shown === 0 ? 'Get a hint' : 'Another hint'} ({shown}/{exercise.hints.length})
          </Button>
        )}
        {shown >= exercise.hints.length && !solution && (
          <Button
            variant="ghost"
            onClick={() => {
              if (window.confirm('Reveal the solution? Try once more first — struggling a little is how it sticks.')) setSolution(true);
            }}
            icon={<Eye size={14} />}
          >
            Show solution
          </Button>
        )}
      </div>
    </div>
  );
}

interface Props {
  exercise: Exercise;
  /** Inline exercises (inside lessons) are more compact. */
  variant?: 'inline' | 'full';
  onPass?: () => void;
}

export function ExerciseRunner({ exercise, variant = 'inline', onPass }: Props) {
  const draft = useProgress((s) => s.drafts[exercise.id]);
  const saveDraft = useProgress((s) => s.saveDraft);
  const markSolved = useProgress((s) => s.markSolved);
  const solved = useProgress((s) => !!s.solved[exercise.id]);
  const [sql, setSql] = useState(draft ?? exercise.starter ?? '');
  const [grading, setGrading] = useState(false);
  const [result, setResult] = useState<GradeResult | null>(null);
  const [view, setView] = useState<'output' | 'feedback'>('output');
  const s = useSqlSession(exercise.dataset, exercise.setup, 'ex');

  useEffect(() => {
    const t = setTimeout(() => saveDraft(exercise.id, sql), 400);
    return () => clearTimeout(t);
  }, [sql, exercise.id, saveDraft]);

  const run = () => {
    setView('output');
    void s.run(sql);
  };

  const submit = async () => {
    setGrading(true);
    setView('feedback');
    try {
      const r = await sqlClient.grade({
        dataset: exercise.dataset,
        setup: exercise.setup,
        learnerSql: sql,
        solution: exercise.solution,
        check: exercise.check,
      });
      setResult(r);
      if (r.passed) {
        markSolved(exercise.id);
        onPass?.();
      }
    } catch (e) {
      setResult({
        passed: false,
        summary: e instanceof TimeoutError ? 'Your query took too long and was stopped.' : 'Grading failed.',
        details: [e instanceof Error ? e.message : String(e)],
        learner: { ok: false, statements: [], ms: 0, error: e instanceof TimeoutError ? 'interrupted' : String(e) },
      });
    } finally {
      setGrading(false);
    }
  };

  const full = variant === 'full';
  const editor = (
    <div className="overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-800">
      <div className="flex flex-wrap items-center gap-1 border-b border-zinc-200 bg-zinc-50 px-2 py-1.5 dark:border-zinc-800 dark:bg-zinc-900">
        <Button variant="secondary" onClick={run} disabled={s.running} icon={<Play size={14} />} title={`Run (${modKey}+Enter)`}>
          Run
        </Button>
        <Button variant="primary" onClick={submit} disabled={grading} icon={<Send size={14} />} title={`Submit (${modKey}+Shift+Enter)`} data-testid="submit">
          {grading ? 'Checking…' : 'Submit'}
        </Button>
        <div className="ml-auto flex items-center">
          <Button variant="ghost" onClick={() => setSql(formatSql(sql))} icon={<Wand2 size={14} />} title="Format SQL" />
          <Button
            variant="ghost"
            onClick={() => {
              void s.reset();
              setResult(null);
            }}
            icon={<RotateCcw size={14} />}
            title="Reset the practice database"
          >
            <span className="hidden sm:inline">Reset DB</span>
          </Button>
        </div>
      </div>
      <SqlEditor value={sql} onChange={setSql} onRun={run} onSubmit={submit} schema={s.schema} minHeight={full ? '180px' : '90px'} placeholder="-- write your SQL here" />
    </div>
  );

  const output = (
    <div className="space-y-2" aria-live="polite">
      {s.notice && <div className="text-xs text-amber-700 dark:text-amber-400">{s.notice}</div>}
      {view === 'feedback' && result && <GradeFeedback result={result} explanation={exercise.explanation} />}
      {view === 'output' && s.out && <RunOutputView out={s.out} schema={s.schema} sql={s.ranSql} maxHeight={full ? '360px' : '260px'} />}
      {view === 'output' && result && (
        <button onClick={() => setView('feedback')} className="text-xs text-accent-700 hover:underline dark:text-accent-400">
          Show last submission feedback
        </button>
      )}
    </div>
  );

  if (full) {
    return (
      <div className="grid gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="space-y-5">
          <div>
            <Markdown source={exercise.prompt} />
          </div>
          {exercise.check.kind === 'state' && (
            <p className="text-xs text-zinc-500">
              <strong>Run</strong> changes your practice database (state persists between runs). <strong>Submit</strong> checks your SQL against a fresh copy.
            </p>
          )}
          <ExpectedPreview exercise={exercise} />
          <Hints exercise={exercise} onReveal={setSql} />
          <details className="rounded-lg border border-zinc-200 dark:border-zinc-800">
            <summary className="cursor-pointer px-3 py-2 text-sm font-medium">Database schema</summary>
            <div className="max-h-96 overflow-auto px-2 pb-2 scrollbar-thin">
              <SchemaExplorer schema={s.schema} onPreview={(t) => void s.run(`SELECT * FROM ${t} LIMIT 10;`)} />
            </div>
          </details>
        </div>
        <div className="space-y-3 xl:sticky xl:top-20 xl:self-start">
          {editor}
          {output}
        </div>
      </div>
    );
  }

  return (
    <div className="not-prose my-6 rounded-xl border-2 border-accent-200 bg-accent-50/40 p-4 dark:border-accent-900/60 dark:bg-accent-950/10" data-testid="exercise">
      <div className="mb-2 flex items-center gap-2">
        <span className="rounded-md bg-accent-700 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">Try it</span>
        <span className="font-semibold">{exercise.title}</span>
        <DifficultyBadge level={exercise.difficulty} />
        {solved && (
          <span className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 size={14} /> Solved
          </span>
        )}
      </div>
      <div className="mb-3">
        <Markdown source={exercise.prompt} compact />
      </div>
      <div className="space-y-3">
        {editor}
        {output}
        <ExpectedPreview exercise={exercise} />
        <Hints exercise={exercise} onReveal={setSql} />
      </div>
    </div>
  );
}
