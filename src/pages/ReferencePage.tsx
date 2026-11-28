import { Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { REFERENCE } from '../content/reference';
import { CodeBlock } from '../components/markdown/Markdown';
import { InlineMd } from '../components/markdown/InlineMd';
import { Playground } from '../components/sql/Playground';
import { slugify } from '../components/markdown/slug';

export default function ReferencePage() {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const sections = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return REFERENCE.map((s) => ({
      ...s,
      entries: s.entries.filter((e) => !needle || [e.name, e.syntax, e.description, e.dialect ?? ''].join(' ').toLowerCase().includes(needle)),
    })).filter((s) => s.entries.length);
  }, [q]);

  return (
    <div className="mx-auto flex w-full max-w-6xl gap-8 px-4 py-8">
      <nav className="sticky top-20 hidden h-fit w-48 shrink-0 space-y-1 text-sm lg:block" aria-label="Reference sections">
        {REFERENCE.map((s) => (
          <a key={s.title} href={`#${slugify(s.title)}`} className="block rounded px-2 py-1 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800">
            {s.title}
          </a>
        ))}
      </nav>
      <div className="min-w-0 flex-1">
        <h1 className="text-3xl font-bold tracking-tight">SQL Reference</h1>
        <p className="mt-2 text-zinc-500">SQLite syntax at a glance. Click an entry with ▶ to try its example live.</p>
        <label className="relative mt-5 block">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search: join, date, window, null…"
            className="w-full rounded-lg border border-zinc-300 bg-white py-2 pl-9 pr-3 outline-none focus:border-accent-500 dark:border-zinc-700 dark:bg-zinc-900"
            aria-label="Search the reference"
          />
        </label>
        {sections.length === 0 && <p className="mt-8 text-zinc-500">No matches.</p>}
        {sections.map((s) => (
          <section key={s.title} id={slugify(s.title)} className="scroll-mt-20">
            <h2 className="mt-10 mb-3 text-xl font-semibold">{s.title}</h2>
            <div className="divide-y divide-zinc-200 rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
              {s.entries.map((e) => {
                const key = `${s.title}/${e.name}`;
                const isOpen = open === key;
                return (
                  <div key={e.name} className="p-4">
                    <button className="flex w-full items-baseline gap-3 text-left" onClick={() => setOpen(isOpen ? null : key)} aria-expanded={isOpen}>
                      <span className="w-40 shrink-0 font-semibold text-zinc-900 dark:text-white">{e.name}</span>
                      <span className="text-sm text-zinc-600 dark:text-zinc-400">
                        <InlineMd text={e.description} />
                      </span>
                      {e.example && <span className="ml-auto shrink-0 text-xs text-accent-700 dark:text-accent-400">{isOpen ? '▼' : '▶'} try</span>}
                    </button>
                    <CodeBlock code={e.syntax} lang="sql" />
                    {e.dialect && <p className="text-xs text-violet-700 dark:text-violet-400">Other databases: {e.dialect}</p>}
                    {isOpen && e.example && <Playground initialSql={e.example} dataset={e.db ?? 'bookstore'} />}
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
