import { ArrowRight, BookOpen, Code2, Flame, ListChecks, RotateCcw, TerminalSquare } from 'lucide-react';
import { Link } from 'react-router-dom';
import { COURSE } from '../content/course';
import { STEPS, TOTALS } from '../content/registry';
import { useChapterCompletion, useIsDone } from '../components/layout/useCompletion';
import { QUIZ_PASS, streak, useProgress } from '../store/progress';

function Ring({ value }: { value: number }) {
  const r = 18;
  const c = 2 * Math.PI * r;
  return (
    <svg width="44" height="44" viewBox="0 0 44 44" className="shrink-0" aria-hidden>
      <circle cx="22" cy="22" r={r} fill="none" strokeWidth="4" className="stroke-zinc-200 dark:stroke-zinc-800" />
      <circle
        cx="22"
        cy="22"
        r={r}
        fill="none"
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - value)}
        transform="rotate(-90 22 22)"
        className="stroke-accent-600 transition-all dark:stroke-accent-400"
      />
      <text x="22" y="26" textAnchor="middle" className="fill-zinc-600 text-[10px] font-semibold dark:fill-zinc-300">
        {Math.round(value * 100)}%
      </text>
    </svg>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
      <div className="flex items-center gap-2 text-sm text-zinc-500">
        {icon} {label}
      </div>
      <div className="mt-1 text-2xl font-bold tabular-nums">{value}</div>
    </div>
  );
}

export default function Home() {
  const { completedLessons, solved, quizBest, lastVisited, activeDays, reset } = useProgress();
  const isDone = useIsDone();
  const chapterDone = useChapterCompletion();
  const firstTodo = STEPS.find((s) => !isDone(s));
  const resume = lastVisited ?? STEPS[0].path;
  const started = Object.keys(completedLessons).length + Object.keys(solved).length > 0;
  const lessonsDone = STEPS.filter((s) => s.kind === 'lesson' && isDone(s)).length;
  const challengesDone = STEPS.filter((s) => s.kind === 'challenge' && isDone(s)).length;
  const quizzesPassed = Object.values(quizBest).filter((v) => v >= QUIZ_PASS).length;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-8">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-accent-800 via-accent-700 to-teal-600 px-6 py-12 text-white sm:px-12">
        <div className="pointer-events-none absolute -right-10 -top-10 font-mono text-[11px] leading-5 text-white/10 select-none sm:text-xs" aria-hidden>
          {Array.from({ length: 14 }, (_, i) => (
            <div key={i}>SELECT title, price FROM books WHERE price &gt; {10 + i} ORDER BY price DESC;</div>
          ))}
        </div>
        <div className="relative max-w-2xl">
          <div className="inline-block rounded-full bg-white/15 px-3 py-1 text-sm">Hands-on SQL, from first SELECT to window functions</div>
          <h1 className="mt-4 text-4xl font-bold tracking-tight sm:text-5xl">Query Lab</h1>
          <p className="mt-4 text-lg text-accent-50/90">
            Learn SQL by running it. Every lesson has live examples you can edit, every chapter ends with graded challenges, and a real SQLite database runs right
            here in your browser.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to={started ? resume : STEPS[0].path} className="inline-flex items-center gap-2 rounded-lg bg-white px-5 py-2.5 font-semibold text-accent-800 hover:bg-accent-50" data-testid="start-course">
              {started ? 'Continue learning' : 'Start the course'} <ArrowRight size={18} />
            </Link>
            <Link to="/playground" className="inline-flex items-center gap-2 rounded-lg bg-white/15 px-5 py-2.5 font-medium hover:bg-white/25">
              <TerminalSquare size={18} /> Open playground
            </Link>
          </div>
          <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-accent-50/80">
            <span>{COURSE.length} chapters</span>
            <span>{TOTALS.lessons} lessons</span>
            <span>{TOTALS.challenges} challenges</span>
            <span>{TOTALS.exercises} inline exercises</span>
            <span>{TOTALS.quizQuestions} quiz questions</span>
          </div>
        </div>
      </section>

      {started && (
        <section className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat icon={<BookOpen size={15} />} label="Lessons" value={`${lessonsDone}/${TOTALS.lessons}`} />
          <Stat icon={<Code2 size={15} />} label="Challenges" value={`${challengesDone}/${TOTALS.challenges}`} />
          <Stat icon={<ListChecks size={15} />} label="Quizzes passed" value={`${quizzesPassed}/${COURSE.filter((c) => c.quiz.length).length}`} />
          <Stat icon={<Flame size={15} className="text-orange-500" />} label="Day streak" value={String(streak(activeDays))} />
        </section>
      )}
      {started && firstTodo && (
        <Link to={firstTodo.path} className="mt-3 flex items-center gap-2 rounded-xl border border-dashed border-accent-300 px-4 py-3 text-sm hover:bg-accent-50 dark:border-accent-800 dark:hover:bg-accent-950/20">
          <span className="text-zinc-500">Next up:</span>
          <span className="font-medium">{firstTodo.kind === 'lesson' ? firstTodo.lesson.title : firstTodo.kind === 'quiz' ? `${firstTodo.chapter.title} Quiz` : firstTodo.exercise.title}</span>
          <ArrowRight size={14} className="ml-auto text-accent-600" />
        </Link>
      )}

      <section className="mt-12">
        <h2 className="text-2xl font-bold tracking-tight">Course chapters</h2>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {COURSE.map((ch) => {
            const { done, total } = chapterDone(ch);
            return (
              <Link
                key={ch.slug}
                to={`/learn/${ch.slug}`}
                className="group flex gap-4 rounded-2xl border border-zinc-200 p-5 transition-colors hover:border-accent-400 hover:bg-zinc-50/60 dark:border-zinc-800 dark:hover:bg-zinc-900/60"
                data-testid="chapter-card"
              >
                <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-50 font-mono text-lg font-bold text-accent-700 dark:bg-accent-950/40 dark:text-accent-400">
                  {String(ch.number).padStart(2, '0')}
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold text-zinc-900 group-hover:text-accent-800 dark:text-white dark:group-hover:text-accent-300">{ch.title}</h3>
                  <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{ch.summary}</p>
                  <div className="mt-2 text-xs text-zinc-500">
                    {ch.lessons.length} lessons · {ch.challenges.length} challenges{ch.quiz.length ? ' · quiz' : ''}
                  </div>
                </div>
                <Ring value={total ? done / total : 0} />
              </Link>
            );
          })}
        </div>
      </section>

      <footer className="mt-16 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-6 text-sm text-zinc-500 dark:border-zinc-800">
        <span>Progress is saved in this browser only.</span>
        <button
          onClick={() => {
            if (window.confirm('Reset ALL progress, drafts and notes? This cannot be undone.')) reset();
          }}
          className="inline-flex items-center gap-1.5 hover:text-rose-600"
        >
          <RotateCcw size={14} /> Reset progress
        </button>
      </footer>
    </div>
  );
}
