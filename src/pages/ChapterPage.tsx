import { ArrowRight, Clock } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { findChapter, STEPS } from '../content/registry';
import { DifficultyBadge } from '../components/exercise/ExerciseRunner';
import { StatusIcon } from '../components/layout/StatusIcon';
import { useChapterCompletion, useIsDone } from '../components/layout/useCompletion';
import NotFound from './NotFound';

export default function ChapterPage() {
  const chapter = findChapter(useParams().chapter);
  const isDone = useIsDone();
  const completion = useChapterCompletion();
  if (!chapter) return <NotFound />;
  const steps = STEPS.filter((s) => s.chapter.slug === chapter.slug);
  const firstTodo = steps.find((s) => !isDone(s)) ?? steps[0];
  const { done, total } = completion(chapter);
  const minutes = chapter.lessons.reduce((n, l) => n + l.minutes, 0);

  return (
    <div className="px-4 py-10 sm:px-8 lg:px-12">
      <div className="mx-auto max-w-3xl">
        <div className="text-sm font-semibold uppercase tracking-wide text-accent-700 dark:text-accent-400">Chapter {chapter.number}</div>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-zinc-900 sm:text-4xl dark:text-white">{chapter.title}</h1>
        <p className="mt-3 text-lg text-zinc-600 dark:text-zinc-400">{chapter.summary}</p>
        <div className="mt-4 flex flex-wrap items-center gap-4 text-sm text-zinc-500">
          <span>{chapter.lessons.length} lessons</span>
          <span>{chapter.exercises.length} inline exercises</span>
          <span>{chapter.challenges.length} challenges</span>
          <span className="inline-flex items-center gap-1">
            <Clock size={14} /> ~{minutes} min reading
          </span>
        </div>
        <div className="mt-5 flex items-center gap-3">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
            <div className="h-full bg-accent-600" style={{ width: `${(done / total) * 100}%` }} />
          </div>
          <span className="text-sm tabular-nums text-zinc-500">
            {done}/{total}
          </span>
        </div>
        {firstTodo && (
          <Link to={firstTodo.path} className="mt-6 inline-flex items-center gap-2 rounded-lg bg-accent-700 px-4 py-2 font-medium text-white hover:bg-accent-800">
            {done === 0 ? 'Start chapter' : done === total ? 'Review chapter' : 'Continue'} <ArrowRight size={16} />
          </Link>
        )}

        <h2 className="mt-12 mb-3 text-sm font-semibold uppercase tracking-wide text-zinc-500">Lessons</h2>
        <ol className="divide-y divide-zinc-200 rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {steps
            .filter((s) => s.kind === 'lesson')
            .map((s, i) => (
              <li key={s.path}>
                <Link to={s.path} className="flex items-center gap-3 px-4 py-3 hover:bg-zinc-50 dark:hover:bg-zinc-900">
                  <StatusIcon done={isDone(s)} kind="lesson" />
                  <span className="w-6 text-sm tabular-nums text-zinc-400">{i + 1}.</span>
                  <span className="flex-1 font-medium">{s.kind === 'lesson' && s.lesson.title}</span>
                  <span className="text-xs text-zinc-400">{s.kind === 'lesson' && `${s.lesson.minutes} min`}</span>
                </Link>
              </li>
            ))}
        </ol>

        {chapter.quiz.length > 0 && (
          <>
            <h2 className="mt-10 mb-3 text-sm font-semibold uppercase tracking-wide text-zinc-500">Quiz</h2>
            {steps
              .filter((s) => s.kind === 'quiz')
              .map((s) => (
                <Link key={s.path} to={s.path} className="flex items-center gap-3 rounded-xl border border-zinc-200 px-4 py-3 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900">
                  <StatusIcon done={isDone(s)} kind="quiz" />
                  <span className="flex-1 font-medium">{chapter.title} Quiz</span>
                  <span className="text-xs text-zinc-400">{chapter.quiz.length} questions</span>
                </Link>
              ))}
          </>
        )}

        {chapter.challenges.length > 0 && (
          <>
            <h2 className="mt-10 mb-3 text-sm font-semibold uppercase tracking-wide text-zinc-500">Challenges</h2>
            <ul className="grid gap-2 sm:grid-cols-2">
              {steps
                .filter((s) => s.kind === 'challenge')
                .map((s) =>
                  s.kind === 'challenge' ? (
                    <li key={s.path}>
                      <Link to={s.path} className="flex h-full items-center gap-3 rounded-xl border border-zinc-200 px-4 py-3 hover:border-accent-400 dark:border-zinc-800">
                        <StatusIcon done={isDone(s)} kind="challenge" />
                        <span className="flex-1 font-medium">{s.exercise.title}</span>
                        <DifficultyBadge level={s.exercise.difficulty} />
                      </Link>
                    </li>
                  ) : null,
                )}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
