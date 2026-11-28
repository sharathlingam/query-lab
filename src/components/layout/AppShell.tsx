import { BookOpen, Database, Library, Moon, Sun, TerminalSquare } from 'lucide-react';
import { useEffect } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { STEPS } from '../../content/registry';
import { useProgress } from '../../store/progress';
import { useCourseCompletion } from './useCompletion';
import { useTheme } from './useTheme';

const navCls = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors ${
    isActive
      ? 'bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-white'
      : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
  }`;

export function AppShell() {
  const { dark, toggle } = useTheme();
  const location = useLocation();
  const visit = useProgress((s) => s.visit);
  const { done, total } = useCourseCompletion();
  const pct = total ? Math.round((done / total) * 100) : 0;

  useEffect(() => {
    if (STEPS.some((s) => s.path === location.pathname)) visit(location.pathname);
    window.scrollTo(0, 0);
  }, [location.pathname, visit]);

  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/85 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/85">
        <div className="mx-auto flex h-14 max-w-[1600px] items-center gap-2 px-4">
          <NavLink to="/" className="mr-2 flex items-center gap-2 font-semibold text-zinc-900 dark:text-white">
            <span className="grid size-7 place-items-center rounded-lg bg-accent-700 text-accent-50">
              <Database size={16} />
            </span>
            <span className="hidden sm:inline">Query Lab</span>
          </NavLink>
          <nav className="flex items-center gap-1">
            <NavLink to="/" end className={navCls}>
              <BookOpen size={15} /> <span className="hidden sm:inline">Course</span>
            </NavLink>
            <NavLink to="/playground" className={navCls}>
              <TerminalSquare size={15} /> <span className="hidden sm:inline">Playground</span>
            </NavLink>
            <NavLink to="/reference" className={navCls}>
              <Library size={15} /> <span className="hidden sm:inline">Reference</span>
            </NavLink>
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <div className="hidden items-center gap-2 text-xs text-zinc-500 md:flex" title={`${done} of ${total} steps complete`}>
              <div className="h-1.5 w-28 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                <div className="h-full rounded-full bg-accent-600 transition-all" style={{ width: `${pct}%` }} />
              </div>
              {pct}%
            </div>
            <button
              onClick={toggle}
              className="rounded-md p-2 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
              aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
            >
              {dark ? <Sun size={17} /> : <Moon size={17} />}
            </button>
          </div>
        </div>
      </header>
      <Outlet />
    </div>
  );
}
