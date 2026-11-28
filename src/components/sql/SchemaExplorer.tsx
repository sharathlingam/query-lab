import { ChevronRight, Eye, KeyRound, Link2, Table2, Zap } from 'lucide-react';
import { useState } from 'react';
import type { SchemaInfo, SchemaTable } from '../../engine/types';

function TableNode({ t, onPreview, defaultOpen }: { t: SchemaTable; onPreview?: (name: string) => void; defaultOpen: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <li>
      <div className="group flex items-center gap-1">
        <button onClick={() => setOpen(!open)} className="flex min-w-0 flex-1 items-center gap-1.5 rounded px-1 py-1 text-left hover:bg-zinc-100 dark:hover:bg-zinc-800" aria-expanded={open}>
          <ChevronRight size={13} className={`shrink-0 text-zinc-400 transition-transform ${open ? 'rotate-90' : ''}`} />
          {t.kind === 'view' ? <Eye size={13} className="shrink-0 text-violet-500" /> : <Table2 size={13} className="shrink-0 text-accent-600" />}
          <span className="truncate font-mono text-[12.5px] font-medium">{t.name}</span>
          {t.rowCount !== null && <span className="ml-auto pl-1 text-[11px] tabular-nums text-zinc-400">{t.rowCount}</span>}
        </button>
        {onPreview && (
          <button
            onClick={() => onPreview(t.name)}
            className="rounded px-1.5 py-0.5 text-[11px] text-zinc-500 opacity-0 hover:bg-zinc-100 hover:text-accent-700 group-hover:opacity-100 focus:opacity-100 dark:hover:bg-zinc-800"
            title={`SELECT * FROM ${t.name} LIMIT 10`}
          >
            preview
          </button>
        )}
      </div>
      {open && (
        <ul className="mb-1 ml-5 border-l border-zinc-200 pl-2 dark:border-zinc-800">
          {t.columns.map((c) => {
            const fk = t.foreignKeys.find((f) => f.from === c.name);
            return (
              <li key={c.name} className="flex items-center gap-1.5 py-0.5 font-mono text-[12px]">
                {c.pk ? <KeyRound size={11} className="shrink-0 text-amber-500" aria-label="primary key" /> : fk ? <Link2 size={11} className="shrink-0 text-sky-500" aria-label="foreign key" /> : <span className="w-[11px] shrink-0" />}
                <span className="truncate">{c.name}</span>
                <span className="ml-auto shrink-0 pl-2 text-[10.5px] uppercase text-zinc-400">
                  {c.type || 'any'}
                  {c.notnull && !c.pk ? ' ·nn' : ''}
                </span>
              </li>
            );
          })}
          {t.foreignKeys.length > 0 && (
            <li className="pt-1 text-[11px] text-zinc-500">
              {t.foreignKeys.map((f) => (
                <div key={f.from}>
                  {f.from} → {f.table}.{f.to}
                </div>
              ))}
            </li>
          )}
        </ul>
      )}
    </li>
  );
}

export function SchemaExplorer({ schema, onPreview, expandAll = false }: { schema?: SchemaInfo; onPreview?: (name: string) => void; expandAll?: boolean }) {
  if (!schema) return <div className="p-3 text-xs text-zinc-400">Loading schema…</div>;
  if (!schema.tables.length) return <div className="p-3 text-xs text-zinc-500">No tables yet. Create one with CREATE TABLE.</div>;
  return (
    <div className="text-sm" data-testid="schema-explorer">
      <ul className="space-y-0.5">
        {schema.tables.map((t) => (
          <TableNode key={t.name} t={t} onPreview={onPreview} defaultOpen={expandAll || schema.tables.length <= 2} />
        ))}
      </ul>
      {(schema.indexes.length > 0 || schema.triggers.length > 0) && (
        <div className="mt-3 space-y-1 border-t border-zinc-200 pt-2 text-[12px] dark:border-zinc-800">
          {schema.indexes.map((i) => (
            <div key={i.name} className="flex items-center gap-1.5 font-mono text-zinc-600 dark:text-zinc-400" title={i.sql ?? 'automatic index'}>
              <Zap size={11} className="text-amber-500" /> {i.name} <span className="text-zinc-400">on {i.table}</span>
            </div>
          ))}
          {schema.triggers.map((t) => (
            <div key={t.name} className="flex items-center gap-1.5 font-mono text-zinc-600 dark:text-zinc-400" title={t.sql}>
              <Zap size={11} className="text-violet-500" /> trigger {t.name} <span className="text-zinc-400">on {t.table}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
