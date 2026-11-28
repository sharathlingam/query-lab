import type { ReactNode } from 'react';

const KEYWORDS = new Set(
  `select from where and or not in is null as on join inner left right full outer cross natural using group by order having limit offset
  distinct all union intersect except insert into values update set delete create table view index unique primary key foreign references
  default check constraint drop alter add column rename to if exists begin commit rollback transaction savepoint release with recursive
  case when then else end between like glob escape asc desc nulls first last over partition rows range groups preceding following current row
  unbounded window filter cast collate returning conflict do nothing replace trigger before after instead of for each new old explain query plan
  integer text real blob numeric strict without rowid autoincrement vacuum pragma true false cascade restrict no action temp temporary`.split(/\s+/),
);

const TOKEN = /(--[^\n]*|\/\*[\s\S]*?\*\/)|('(?:[^']|'')*')|("(?:[^"]|"")*")|(\b\d+(?:\.\d+)?\b)|([A-Za-z_][A-Za-z0-9_]*)(?=\s*\()|([A-Za-z_][A-Za-z0-9_]*)/g;

export function highlightSql(code: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let i = 0;
  for (const m of code.matchAll(TOKEN)) {
    if (m.index! > last) out.push(code.slice(last, m.index));
    const [text, comment, str, ident, num, fn, word] = m;
    let cls = '';
    if (comment) cls = 'text-zinc-400 italic';
    else if (str) cls = 'text-emerald-700 dark:text-emerald-400';
    else if (ident) cls = 'text-zinc-700 dark:text-zinc-300';
    else if (num) cls = 'text-sky-700 dark:text-sky-300';
    else if (fn) cls = KEYWORDS.has(fn.toLowerCase()) ? 'text-violet-700 font-semibold dark:text-violet-300' : 'text-amber-700 dark:text-amber-300';
    else if (word && KEYWORDS.has(word.toLowerCase())) cls = 'text-violet-700 font-semibold dark:text-violet-300';
    out.push(cls ? <span key={i++} className={cls}>{text}</span> : text);
    last = m.index! + text.length;
  }
  if (last < code.length) out.push(code.slice(last));
  return out;
}
