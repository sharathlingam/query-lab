import { highlightSql } from '../markdown/highlight';

export function CodeBlockLines({ lines }: { lines: { text: string; active?: boolean; done?: boolean; badge?: string }[] }) {
  return (
    <pre className="overflow-x-auto rounded-lg border border-zinc-200 bg-zinc-50 py-2 font-mono text-[12.5px] leading-6 scrollbar-thin dark:border-zinc-800 dark:bg-zinc-950">
      {lines.map((l, i) => (
        <div
          key={i}
          className={`flex items-center gap-2 px-3 transition-colors duration-300 ${l.active ? 'bg-amber-100 dark:bg-amber-900/40' : l.done ? 'opacity-60' : ''}`}
        >
          {l.badge && (
            <span className={`grid size-5 shrink-0 place-items-center rounded-full text-[10px] font-bold ${l.active ? 'bg-amber-500 text-white' : 'bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'}`}>
              {l.badge}
            </span>
          )}
          <code className="whitespace-pre">{highlightSql(l.text)}</code>
        </div>
      ))}
    </pre>
  );
}
