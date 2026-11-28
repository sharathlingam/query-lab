import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { neighbours, type Step } from '../../content/registry';

const label = (s: Step) => (s.kind === 'lesson' ? s.lesson.title : s.kind === 'quiz' ? `${s.chapter.title} Quiz` : s.exercise.title);
const kind = (s: Step) => (s.kind === 'lesson' ? `Chapter ${s.chapter.number}` : s.kind === 'quiz' ? 'Quiz' : 'Challenge');

export function StepNav({ path, onNext }: { path: string; onNext?: () => void }) {
  const { prev, next } = neighbours(path);
  return (
    <div className="mt-12 grid gap-3 border-t border-zinc-200 pt-6 sm:grid-cols-2 dark:border-zinc-800">
      {prev ? (
        <Link to={prev.path} className="group rounded-lg border border-zinc-200 p-3 hover:border-accent-400 dark:border-zinc-800">
          <div className="flex items-center gap-1 text-xs text-zinc-500">
            <ArrowLeft size={12} /> Previous · {kind(prev)}
          </div>
          <div className="mt-0.5 font-medium group-hover:text-accent-700 dark:group-hover:text-accent-400">{label(prev)}</div>
        </Link>
      ) : (
        <span />
      )}
      {next && (
        <Link
          to={next.path}
          onClick={onNext}
          className="group rounded-lg border border-zinc-200 p-3 text-right hover:border-accent-400 sm:col-start-2 dark:border-zinc-800"
          data-testid="next-step"
        >
          <div className="flex items-center justify-end gap-1 text-xs text-zinc-500">
            Next · {kind(next)} <ArrowRight size={12} />
          </div>
          <div className="mt-0.5 font-medium group-hover:text-accent-700 dark:group-hover:text-accent-400">{label(next)}</div>
        </Link>
      )}
    </div>
  );
}
