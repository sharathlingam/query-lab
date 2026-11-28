import { Link, useParams } from 'react-router-dom';
import { findChapter } from '../content/registry';
import { StepNav } from '../components/layout/StepNav';
import { Quiz } from '../components/quiz/Quiz';
import { QUIZ_PASS, useProgress } from '../store/progress';
import NotFound from './NotFound';

export default function QuizPage() {
  const chapter = findChapter(useParams().chapter);
  const record = useProgress((s) => s.recordQuiz);
  const best = useProgress((s) => (chapter ? s.quizBest[chapter.slug] : undefined));
  if (!chapter || !chapter.quiz.length) return <NotFound />;
  return (
    <div className="px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-2xl">
        <div className="mb-2 text-sm text-zinc-500">
          <Link to={`/learn/${chapter.slug}`} className="hover:text-accent-700">
            Chapter {chapter.number} · {chapter.title}
          </Link>
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-white">{chapter.title} Quiz</h1>
        <p className="mt-2 mb-8 text-zinc-500">
          {chapter.quiz.length} questions · {Math.round(QUIZ_PASS * 100)}% to pass
          {best !== undefined && ` · your best: ${Math.round(best * 100)}%`}
        </p>
        <Quiz key={chapter.slug} questions={chapter.quiz} onFinish={(score) => record(chapter.slug, score)} />
        <StepNav path={`/learn/${chapter.slug}/quiz`} />
      </div>
    </div>
  );
}
