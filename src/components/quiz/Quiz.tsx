import { CheckCircle2, RotateCcw, Trophy, XCircle } from 'lucide-react';
import { useState } from 'react';
import type { QuizQuestion } from '../../content/types';
import { Markdown } from '../markdown/Markdown';
import { Button } from '../sql/Button';

const isMulti = (q: QuizQuestion) => Array.isArray(q.answer);
const correctSet = (q: QuizQuestion) => new Set(Array.isArray(q.answer) ? q.answer : [q.answer]);

export function isCorrect(q: QuizQuestion, picked: number[]): boolean {
  const want = correctSet(q);
  return picked.length === want.size && picked.every((p) => want.has(p));
}

export function Quiz({ questions, onFinish }: { questions: QuizQuestion[]; onFinish: (score: number) => void }) {
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number[]>([]);
  const [checked, setChecked] = useState(false);
  const [results, setResults] = useState<boolean[]>([]);

  if (i >= questions.length) {
    const score = results.filter(Boolean).length / questions.length;
    return (
      <div className="animate-pop rounded-xl border border-zinc-200 p-8 text-center dark:border-zinc-800" data-testid="quiz-result">
        <Trophy size={40} className={`mx-auto ${score >= 0.7 ? 'text-amber-500' : 'text-zinc-400'}`} />
        <div className="mt-3 text-3xl font-bold">
          {results.filter(Boolean).length} / {questions.length}
        </div>
        <p className="mt-1 text-zinc-600 dark:text-zinc-400">
          {score === 1 ? 'Perfect score!' : score >= 0.7 ? 'Passed — great job.' : 'Not quite there yet. Review the lessons and try again (70% to pass).'}
        </p>
        <div className="mx-auto mt-6 flex max-w-md flex-wrap justify-center gap-1.5">
          {results.map((r, k) => (
            <span key={k} className={`grid size-7 place-items-center rounded-full text-xs font-semibold ${r ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300' : 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300'}`}>
              {k + 1}
            </span>
          ))}
        </div>
        <Button
          className="mt-6"
          onClick={() => {
            setI(0);
            setResults([]);
            setPicked([]);
            setChecked(false);
          }}
          icon={<RotateCcw size={14} />}
        >
          Retake quiz
        </Button>
      </div>
    );
  }

  const q = questions[i];
  const multi = isMulti(q);
  const want = correctSet(q);
  const ok = checked && isCorrect(q, picked);

  const toggle = (k: number) => {
    if (checked) return;
    setPicked((p) => (multi ? (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]) : [k]));
  };

  const next = () => {
    const nextResults = [...results, isCorrect(q, picked)];
    setResults(nextResults);
    setPicked([]);
    setChecked(false);
    if (i + 1 >= questions.length) onFinish(nextResults.filter(Boolean).length / questions.length);
    setI(i + 1);
  };

  return (
    <div data-testid="quiz">
      <div className="mb-4 flex items-center gap-3 text-sm text-zinc-500">
        Question {i + 1} of {questions.length}
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
          <div className="h-full bg-accent-600 transition-all" style={{ width: `${(i / questions.length) * 100}%` }} />
        </div>
      </div>
      <div className="mb-4 text-lg">
        <Markdown source={q.prompt} />
      </div>
      {multi && <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">Select all that apply</div>}
      <div className="space-y-2" role={multi ? 'group' : 'radiogroup'}>
        {q.options.map((opt, k) => {
          const selected = picked.includes(k);
          const isRight = want.has(k);
          let cls = 'border-zinc-200 hover:border-accent-400 dark:border-zinc-700';
          if (selected && !checked) cls = 'border-accent-500 bg-accent-50 ring-1 ring-accent-500 dark:bg-accent-950/30';
          if (checked && isRight) cls = 'border-emerald-400 bg-emerald-50 dark:bg-emerald-950/30';
          if (checked && selected && !isRight) cls = 'border-rose-400 bg-rose-50 dark:bg-rose-950/30';
          return (
            <button
              key={k}
              role={multi ? 'checkbox' : 'radio'}
              aria-checked={selected}
              onClick={() => toggle(k)}
              className={`flex w-full items-start gap-3 rounded-lg border p-3 text-left transition-colors ${cls} ${checked ? 'cursor-default' : ''}`}
              data-testid="quiz-option"
            >
              <span className={`mt-0.5 grid size-5 shrink-0 place-items-center border text-[11px] ${multi ? 'rounded' : 'rounded-full'} ${selected ? 'border-accent-600 bg-accent-600 text-white' : 'border-zinc-300 dark:border-zinc-600'}`}>
                {selected ? '✓' : ''}
              </span>
              <span className="min-w-0 flex-1">
                <Markdown source={opt} compact />
              </span>
              {checked && isRight && <CheckCircle2 size={18} className="shrink-0 text-emerald-600" />}
              {checked && selected && !isRight && <XCircle size={18} className="shrink-0 text-rose-600" />}
            </button>
          );
        })}
      </div>
      {checked && (
        <div className={`animate-pop mt-4 rounded-lg border p-3 ${ok ? 'border-emerald-200 bg-emerald-50 dark:border-emerald-900/50 dark:bg-emerald-950/20' : 'border-amber-200 bg-amber-50 dark:border-amber-900/50 dark:bg-amber-950/20'}`} data-testid="quiz-explanation">
          <div className="mb-1 font-semibold">{ok ? 'Correct!' : 'Not quite.'}</div>
          <Markdown source={q.explanation} compact />
        </div>
      )}
      <div className="mt-5 flex justify-end">
        {!checked ? (
          <Button variant="primary" disabled={picked.length === 0} onClick={() => setChecked(true)} data-testid="quiz-check">
            Check answer
          </Button>
        ) : (
          <Button variant="primary" onClick={next} data-testid="quiz-next">
            {i + 1 >= questions.length ? 'See results' : 'Next question'}
          </Button>
        )}
      </div>
    </div>
  );
}
