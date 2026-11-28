import { ChevronDown, Menu, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useParams } from 'react-router-dom';
import { COURSE } from '../../content/course';
import { STEPS } from '../../content/registry';
import { StatusIcon } from './StatusIcon';
import { useChapterCompletion, useIsDone } from './useCompletion';

function Sidebar({ current, onNavigate }: { current?: string; onNavigate: () => void }) {
  const isDone = useIsDone();
  const chapterDone = useChapterCompletion();
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const location = useLocation();

  return (
    <nav className="space-y-1 p-3 text-sm" aria-label="Course contents">
      {COURSE.map((chapter) => {
        const expanded = open[chapter.slug] ?? chapter.slug === current;
        const { done, total } = chapterDone(chapter);
        const steps = STEPS.filter((s) => s.chapter.slug === chapter.slug);
        return (
          <div key={chapter.slug}>
            <button
              onClick={() => setOpen((o) => ({ ...o, [chapter.slug]: !expanded }))}
              className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left font-medium text-zinc-800 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800/60"
              aria-expanded={expanded}
            >
              <span className="grid size-6 shrink-0 place-items-center rounded-md bg-zinc-100 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                {chapter.number}
              </span>
              <span className="flex-1 truncate">{chapter.title}</span>
              <span className="text-xs tabular-nums text-zinc-400">
                {done}/{total}
              </span>
              <ChevronDown size={14} className={`text-zinc-400 transition-transform ${expanded ? '' : '-rotate-90'}`} />
            </button>
            {expanded && (
              <ul className="mb-2 ml-4 border-l border-zinc-200 pl-2 dark:border-zinc-800">
                <li>
                  <NavLink
                    to={`/learn/${chapter.slug}`}
                    end
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      `block rounded-md px-2 py-1.5 text-xs uppercase tracking-wide ${isActive ? 'text-accent-700 dark:text-accent-400' : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'}`
                    }
                  >
                    Overview
                  </NavLink>
                </li>
                {steps.map((step, i) => {
                  const active = location.pathname === step.path;
                  const label = step.kind === 'lesson' ? step.lesson.title : step.kind === 'quiz' ? `${chapter.title} Quiz` : step.exercise.title;
                  const firstChallenge = step.kind === 'challenge' && steps[i - 1]?.kind !== 'challenge';
                  return (
                    <li key={step.path}>
                      {firstChallenge && <div className="mt-2 px-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-zinc-400">Challenges</div>}
                      <NavLink
                        to={step.path}
                        onClick={onNavigate}
                        className={`flex items-center gap-2 rounded-md px-2 py-1.5 ${
                          active
                            ? 'bg-accent-50 font-medium text-accent-800 dark:bg-accent-900/30 dark:text-accent-300'
                            : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/60 dark:hover:text-zinc-200'
                        }`}
                      >
                        <StatusIcon done={isDone(step)} kind={step.kind} />
                        <span className="truncate">{label}</span>
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
    </nav>
  );
}

export function CourseLayout() {
  const { chapter } = useParams();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  useEffect(() => setMobileOpen(false), [location.pathname]);

  return (
    <div className="mx-auto flex w-full max-w-[1600px] flex-1">
      <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-72 shrink-0 overflow-y-auto border-r border-zinc-200 scrollbar-thin lg:block dark:border-zinc-800">
        <Sidebar current={chapter} onNavigate={() => {}} />
      </aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-80 max-w-[85vw] overflow-y-auto bg-white shadow-xl dark:bg-zinc-950">
            <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
              <span className="font-semibold">Contents</span>
              <button onClick={() => setMobileOpen(false)} aria-label="Close contents" className="p-1">
                <X size={18} />
              </button>
            </div>
            <Sidebar current={chapter} onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}
      <main className="min-w-0 flex-1">
        <button
          onClick={() => setMobileOpen(true)}
          className="sticky top-14 z-20 flex w-full items-center gap-2 border-b border-zinc-200 bg-white/90 px-4 py-2 text-sm text-zinc-600 backdrop-blur lg:hidden dark:border-zinc-800 dark:bg-zinc-950/90 dark:text-zinc-400"
        >
          <Menu size={16} /> Course contents
        </button>
        <Outlet />
      </main>
    </div>
  );
}
