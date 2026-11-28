import { Download, FileUp, History, Play, RotateCcw, Trash2, Wand2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { DATASETS } from '../data/datasets';
import { sqlClient } from '../engine/client';
import { Button, modKey } from '../components/sql/Button';
import { formatSql } from '../components/sql/format';
import { formatCell } from '../components/sql/ResultTable';
import { lastResultOf } from '../components/sql/results';
import { RunOutputView } from '../components/sql/RunOutputView';
import { SchemaExplorer } from '../components/sql/SchemaExplorer';
import { SqlEditor } from '../components/sql/SqlEditor';
import { useSqlSession } from '../components/sql/useSqlSession';

const HISTORY_KEY = 'ql-history';
const DRAFT_KEY = 'ql-playground';

function load<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}
function store(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* ignore */
  }
}

function download(name: string, data: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const csvCell = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

export default function PlaygroundPage() {
  const [dataset, setDataset] = useState('bookstore');
  const [fileName, setFileName] = useState<string | null>(null);
  const pendingFile = useRef<Uint8Array | null>(null);
  const [sql, setSql] = useState(() => load(DRAFT_KEY, '-- Explore freely! Nothing here can break.\nSELECT title, price\nFROM books\nORDER BY price DESC\nLIMIT 10;'));
  const [history, setHistory] = useState<string[]>(() => load(HISTORY_KEY, []));
  const [showHistory, setShowHistory] = useState(false);
  const s = useSqlSession(dataset, undefined, 'play', `playground:${dataset}`);
  const fileInput = useRef<HTMLInputElement>(null);
  const { refreshSchema } = s;

  useEffect(() => store(DRAFT_KEY, sql), [sql]);

  useEffect(() => {
    if (dataset.startsWith('file:') && pendingFile.current) {
      const bytes = pendingFile.current;
      pendingFile.current = null;
      void sqlClient.load(`playground:${dataset}`, bytes).then(() => refreshSchema());
    }
  }, [dataset, refreshSchema]);

  const run = () => {
    void s.run(sql);
    if (sql.trim()) {
      const h = [sql, ...history.filter((x) => x !== sql)].slice(0, 30);
      setHistory(h);
      store(HISTORY_KEY, h);
    }
  };

  const last = s.out ? lastResultOf(s.out) : undefined;

  return (
    <div className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-4 px-4 py-6 lg:flex-row">
      <aside className="w-full shrink-0 space-y-3 lg:w-72">
        <div>
          <label htmlFor="dataset" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-500">
            Database
          </label>
          <select
            id="dataset"
            value={dataset.startsWith('file:') ? 'file' : dataset}
            onChange={(e) => {
              if (e.target.value === 'file') fileInput.current?.click();
              else {
                setDataset(e.target.value);
                setFileName(null);
              }
            }}
            className="w-full rounded-md border border-zinc-300 bg-white px-2 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
          >
            {DATASETS.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
            <option value="file">{fileName ? `File: ${fileName}` : 'Open a .sqlite file…'}</option>
          </select>
          <input
            ref={fileInput}
            type="file"
            accept=".sqlite,.sqlite3,.db,.db3"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              pendingFile.current = new Uint8Array(await f.arrayBuffer());
              setFileName(f.name);
              setDataset(`file:${Date.now()}`);
              e.target.value = '';
            }}
          />
          <p className="mt-1.5 text-xs text-zinc-500">{DATASETS.find((d) => d.id === dataset)?.description ?? 'Your own SQLite file, loaded in memory. Changes are not written back unless you download.'}</p>
        </div>
        <div className="rounded-lg border border-zinc-200 p-2 dark:border-zinc-800">
          <div className="mb-1 px-1 text-xs font-semibold uppercase tracking-wide text-zinc-500">Schema</div>
          <div className="max-h-[60vh] overflow-auto scrollbar-thin">
            <SchemaExplorer schema={s.schema} onPreview={(t) => void s.run(`SELECT * FROM "${t}" LIMIT 50;`)} />
          </div>
        </div>
      </aside>

      <section className="min-w-0 flex-1 space-y-3">
        <div className="overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800">
          <div className="flex flex-wrap items-center gap-1 border-b border-zinc-200 bg-zinc-50 px-2 py-1.5 dark:border-zinc-800 dark:bg-zinc-900">
            <Button variant="primary" onClick={run} disabled={s.running} icon={<Play size={14} />}>
              {s.running ? 'Running…' : 'Run'}
            </Button>
            <span className="hidden px-1 text-[11px] text-zinc-400 sm:inline">{modKey}+Enter</span>
            <div className="ml-auto flex flex-wrap items-center gap-0.5">
              <Button variant="ghost" onClick={() => setSql(formatSql(sql))} icon={<Wand2 size={14} />}>
                Format
              </Button>
              <Button variant="ghost" onClick={() => setShowHistory(!showHistory)} icon={<History size={14} />} aria-pressed={showHistory}>
                History
              </Button>
              <Button
                variant="ghost"
                disabled={!last}
                onClick={() => last && download('result.csv', [last.columns.map(csvCell).join(','), ...last.rows.map((r) => r.map((v) => csvCell(v === null ? '' : formatCell(v))).join(','))].join('\n'), 'text/csv')}
                icon={<Download size={14} />}
              >
                CSV
              </Button>
              <Button variant="ghost" onClick={async () => download('database.sqlite', (await sqlClient.export(`playground:${dataset}`)) as BlobPart, 'application/x-sqlite3')} icon={<FileUp size={14} />}>
                .sqlite
              </Button>
              <Button variant="ghost" onClick={() => void s.reset()} disabled={dataset.startsWith('file:')} icon={<RotateCcw size={14} />} title="Restore the database to its original state">
                Reset DB
              </Button>
            </div>
          </div>
          <SqlEditor value={sql} onChange={setSql} onRun={run} schema={s.schema} minHeight="200px" maxHeight="50vh" ariaLabel="Playground SQL editor" />
        </div>
        {showHistory && (
          <div className="rounded-xl border border-zinc-200 p-2 dark:border-zinc-800">
            <div className="mb-1 flex items-center justify-between px-1 text-xs font-semibold uppercase tracking-wide text-zinc-500">
              Recent queries
              <button
                onClick={() => {
                  setHistory([]);
                  store(HISTORY_KEY, []);
                }}
                className="inline-flex items-center gap-1 font-normal normal-case hover:text-rose-600"
              >
                <Trash2 size={12} /> clear
              </button>
            </div>
            {history.length === 0 && <div className="p-2 text-sm text-zinc-500">No history yet.</div>}
            <ul className="max-h-60 overflow-auto scrollbar-thin">
              {history.map((h, i) => (
                <li key={i}>
                  <button onClick={() => setSql(h)} className="block w-full truncate rounded px-2 py-1 text-left font-mono text-xs hover:bg-zinc-100 dark:hover:bg-zinc-800">
                    {h.replace(/\s+/g, ' ')}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {s.notice && <div className="text-sm text-amber-700 dark:text-amber-400">{s.notice}</div>}
        {s.out && <RunOutputView out={s.out} schema={s.schema} sql={s.ranSql} maxHeight="55vh" />}
      </section>
    </div>
  );
}
