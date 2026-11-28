import { CheckCircle2 } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { findChapter } from '../content/registry';
import { DifficultyBadge, ExerciseRunner } from '../components/exercise/ExerciseRunner';
import { StepNav } from '../components/layout/StepNav';
import { useProgress } from '../store/progress';
import NotFound from './NotFound';

export default function ChallengePage() {
  const { chapter: slug, id } = useParams();
  const chapter = findChapter(slug);
  const index = chapter?.challenges.findIndex((c) => c.id === id) ?? -1;
  const solved = useProgress((s) => !!(id && s.solved[id]));
  if (!chapter || index === -1) return <NotFound />;
  const exercise = chapter.challenges[index];
  return (
    <div className="px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-[1400px]">
        <div className="mb-2 text-sm text-zinc-500">
          <Link to={`/learn/${chapter.slug}`} className="hover:text-accent-700">
            Chapter {chapter.number} · {chapter.title}
          </Link>
          <span className="mx-1.5">/</span> Challenge {index + 1} of {chapter.challenges.length}
        </div>
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl dark:text-white">{exercise.title}</h1>
          <DifficultyBadge level={exercise.difficulty} />
          {solved && (
            <span className="inline-flex items-center gap-1 text-sm font-medium text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 size={16} /> Solved
            </span>
          )}
        </div>
        <ExerciseRunner key={exercise.id} exercise={exercise} variant="full" />
        <StepNav path={`/learn/${chapter.slug}/challenge/${exercise.id}`} />
      </div>
    </div>
  );
}
