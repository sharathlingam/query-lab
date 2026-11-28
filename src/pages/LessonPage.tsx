import { CheckCircle2, Clock, NotebookPen } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { findLesson, lessonKey, neighbours } from '../content/registry';
import { StepNav } from '../components/layout/StepNav';
import { Markdown } from '../components/markdown/Markdown';
import { slugify } from '../components/markdown/slug';
import { Button } from '../components/sql/Button';
import { useProgress } from '../store/progress';
import NotFound from './NotFound';

function NotesPanel({ noteKey }: { noteKey: string }) {
  const note = useProgress((s) => s.notes[noteKey] ?? '');
  const save = useProgress((s) => s.saveNote);
  return (
    <div className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
      <label htmlFor="lesson-notes" className="mb-2 flex items-center gap-2 text-sm font-semibold">
        <NotebookPen size={15} /> My notes <span className="font-normal text-zinc-400">(saved in this browser)</span>
      </label>
      <textarea
        id="lesson-notes"
        value={note}
        onChange={(e) => save(noteKey, e.target.value)}
        rows={5}
        placeholder="Write down what clicked, what confused you, queries worth remembering…"
        className="w-full resize-y rounded-lg border border-zinc-200 bg-white p-3 font-mono text-sm outline-none focus:border-accent-500 dark:border-zinc-700 dark:bg-zinc-900"
      />
    </div>
  );
}

export default function LessonPage() {
  const params = useParams();
  const found = findLesson(params.chapter, params.lesson);
  const navigate = useNavigate();
  const completeLesson = useProgress((s) => s.completeLesson);
  const key = found ? lessonKey(found.chapter.slug, found.lesson.slug) : '';
  const done = useProgress((s) => !!s.completedLessons[key]);
  const [showNotes, setShowNotes] = useState(false);
  const hasNotes = useProgress((s) => !!s.notes[key]);

  const toc = useMemo(
    () => (found ? [...found.lesson.body.matchAll(/^## (.+)$/gm)].map((m) => ({ text: m[1].replace(/`/g, ''), id: slugify(m[1].replace(/`/g, '')) })) : []),
    [found],
  );

  if (!found) return <NotFound />;
  const { chapter, lesson, index } = found;
  const path = `/learn/${chapter.slug}/${lesson.slug}`;
  const { next } = neighbours(path);

  return (
    <div className="flex gap-10 px-4 py-8 sm:px-8 lg:px-12">
      <article className="mx-auto w-full max-w-3xl min-w-0">
        <div className="mb-2 text-sm text-zinc-500">
          <Link to={`/learn/${chapter.slug}`} className="hover:text-accent-700">
            Chapter {chapter.number} · {chapter.title}
          </Link>
          <span className="mx-1.5">/</span> Lesson {index + 1} of {chapter.lessons.length}
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900 sm:text-4xl dark:text-white">{lesson.title}</h1>
        <div className="mt-3 mb-8 flex items-center gap-4 text-sm text-zinc-500">
          <span className="inline-flex items-center gap-1">
            <Clock size={14} /> {lesson.minutes} min
          </span>
          {done && (
            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 size={14} /> Completed
            </span>
          )}
          <button onClick={() => setShowNotes(!showNotes)} className="ml-auto inline-flex items-center gap-1 hover:text-accent-700">
            <NotebookPen size={14} /> {hasNotes ? 'My notes •' : 'Notes'}
          </button>
        </div>
        {showNotes && (
          <div className="mb-8">
            <NotesPanel noteKey={key} />
          </div>
        )}

        <Markdown source={lesson.body} />

        <div className="mt-12 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-zinc-50 p-4 dark:bg-zinc-900">
          <div className="text-sm text-zinc-600 dark:text-zinc-400">{done ? 'Lesson complete — nice work.' : 'Finished reading and trying the examples?'}</div>
          <Button
            variant="primary"
            data-testid="complete-lesson"
            onClick={() => {
              completeLesson(key);
              if (next) navigate(next.path);
            }}
            icon={<CheckCircle2 size={15} />}
          >
            {done ? 'Continue' : 'Mark complete & continue'}
          </Button>
        </div>
        {!showNotes && (
          <div className="mt-6">
            <NotesPanel noteKey={key} />
          </div>
        )}
        <StepNav path={path} />
      </article>
      {toc.length > 2 && (
        <aside className="sticky top-24 hidden h-fit w-56 shrink-0 2xl:block">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-400">On this page</div>
          <ul className="space-y-1.5 border-l border-zinc-200 text-sm dark:border-zinc-800">
            {toc.map((t) => (
              <li key={t.id}>
                <a href={`#${t.id}`} className="-ml-px block border-l border-transparent pl-3 text-zinc-500 hover:border-accent-500 hover:text-zinc-900 dark:hover:text-white">
                  {t.text}
                </a>
              </li>
            ))}
          </ul>
        </aside>
      )}
    </div>
  );
}
