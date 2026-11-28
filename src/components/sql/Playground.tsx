import { Database, Play, RotateCcw, Undo2, Wand2 } from 'lucide-react';
import { useState } from 'react';
import { Button, modKey } from './Button';
import { formatSql } from './format';
import { RunOutputView } from './RunOutputView';
import { SchemaExplorer } from './SchemaExplorer';
import { SqlEditor } from './SqlEditor';
import { useSqlSession } from './useSqlSession';

interface Props {
  initialSql: string;
  dataset?: string;
  setup?: string;
  /** Run once automatically when mounted (good for read-only demos). */
  autoRun?: boolean;
}

/** Inline, editable SQL example used inside lessons. */
export function Playground({ initialSql, dataset = 'bookstore', setup }: Props) {
  const [sql, setSql] = useState(initialSql);
  const [showSchema, setShowSchema] = useState(false);
  const s = useSqlSession(dataset, setup, 'pg');

  return (
    <div className="not-prose my-5 overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900/40" data-testid="playground">
      <div className="flex flex-wrap items-center gap-1 border-b border-zinc-200 bg-zinc-50 px-2 py-1.5 dark:border-zinc-800 dark:bg-zinc-900">
        <Button variant="primary" onClick={() => s.run(sql)} disabled={s.running} icon={<Play size={14} />} title={`Run (${modKey}+Enter)`}>
          {s.running ? 'Running…' : 'Run'}
        </Button>
        <span className="hidden px-1 text-[11px] text-zinc-400 sm:inline">{modKey}+Enter</span>
        <div className="ml-auto flex items-center gap-0.5">
          <Button variant="ghost" onClick={() => setSql(formatSql(sql))} icon={<Wand2 size={14} />} title="Format SQL">
            <span className="hidden sm:inline">Format</span>
          </Button>
          <Button variant="ghost" onClick={() => setShowSchema(!showSchema)} icon={<Database size={14} />} aria-pressed={showSchema}>
            <span className="hidden sm:inline">Schema</span>
          </Button>
          <Button variant="ghost" onClick={() => setSql(initialSql)} disabled={sql === initialSql} icon={<Undo2 size={14} />} title="Restore the original code (keeps the database)">
            <span className="hidden sm:inline">Revert</span>
          </Button>
          <Button variant="ghost" onClick={() => void s.reset()} icon={<RotateCcw size={14} />} title="Restore the original database (keeps your code)">
            <span className="hidden sm:inline">Reset</span>
          </Button>
        </div>
      </div>
      <div className={showSchema ? 'grid md:grid-cols-[1fr_15rem]' : ''}>
        <SqlEditor value={sql} onChange={setSql} onRun={() => s.run(sql)} schema={s.schema} minHeight="60px" />
        {showSchema && (
          <div className="max-h-80 overflow-auto border-t border-zinc-200 p-2 scrollbar-thin md:border-l md:border-t-0 dark:border-zinc-800">
            <SchemaExplorer schema={s.schema} onPreview={(t) => void s.run(`SELECT * FROM ${t} LIMIT 10;`)} />
          </div>
        )}
      </div>
      {(s.out || s.notice) && (
        <div className="border-t border-zinc-200 p-3 dark:border-zinc-800">
          {s.notice && <div className="mb-2 text-xs text-amber-700 dark:text-amber-400">{s.notice}</div>}
          {s.out && <RunOutputView out={s.out} schema={s.schema} sql={s.ranSql} />}
        </div>
      )}
    </div>
  );
}
