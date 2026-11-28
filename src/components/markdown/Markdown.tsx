import { AlertTriangle, Gauge, Globe2, Info, KeyRound, Lightbulb } from 'lucide-react';
import type { ReactNode } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { findExercise } from '../../content/registry';
import { ExerciseRunner } from '../exercise/ExerciseRunner';
import { Playground } from '../sql/Playground';
import { Widget } from '../widgets/registry';
import { highlightSql } from './highlight';
import { remarkCallouts } from './remarkCallouts';
import { slugify, textOf } from './slug';

const CALLOUTS: Record<string, { label: string; icon: ReactNode; cls: string }> = {
  tip: { label: 'Tip', icon: <Lightbulb size={16} />, cls: 'border-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/20 [&_.callout-label]:text-emerald-700 dark:[&_.callout-label]:text-emerald-400' },
  note: { label: 'Note', icon: <Info size={16} />, cls: 'border-sky-400 bg-sky-50/70 dark:bg-sky-950/20 [&_.callout-label]:text-sky-700 dark:[&_.callout-label]:text-sky-400' },
  info: { label: 'Note', icon: <Info size={16} />, cls: 'border-sky-400 bg-sky-50/70 dark:bg-sky-950/20 [&_.callout-label]:text-sky-700 dark:[&_.callout-label]:text-sky-400' },
  warning: { label: 'Watch out', icon: <AlertTriangle size={16} />, cls: 'border-amber-400 bg-amber-50/70 dark:bg-amber-950/20 [&_.callout-label]:text-amber-700 dark:[&_.callout-label]:text-amber-400' },
  dialect: { label: 'Other databases', icon: <Globe2 size={16} />, cls: 'border-violet-400 bg-violet-50/70 dark:bg-violet-950/20 [&_.callout-label]:text-violet-700 dark:[&_.callout-label]:text-violet-400' },
  perf: { label: 'Performance', icon: <Gauge size={16} />, cls: 'border-orange-400 bg-orange-50/70 dark:bg-orange-950/20 [&_.callout-label]:text-orange-700 dark:[&_.callout-label]:text-orange-400' },
  key: { label: 'Key takeaways', icon: <KeyRound size={16} />, cls: 'border-accent-500 bg-accent-50/70 dark:bg-accent-950/20 [&_.callout-label]:text-accent-700 dark:[&_.callout-label]:text-accent-400' },
};

type HastNode = { type: string; tagName?: string; value?: string; properties?: Record<string, unknown>; data?: { meta?: string }; children?: HastNode[] };

const hastText = (n: HastNode): string => (n.type === 'text' ? (n.value ?? '') : (n.children ?? []).map(hastText).join(''));

function parseMeta(meta = ''): Record<string, string | true> {
  const out: Record<string, string | true> = {};
  for (const part of meta.split(/\s+/).filter(Boolean)) {
    const [k, v] = part.split('=');
    out[k] = v ?? true;
  }
  return out;
}

export function CodeBlock({ code, lang }: { code: string; lang?: string }) {
  return (
    <pre className="not-prose my-4 overflow-x-auto rounded-lg border border-zinc-200 bg-zinc-50 px-4 py-3 font-mono text-[13px] leading-relaxed scrollbar-thin dark:border-zinc-800 dark:bg-zinc-900">
      <code>{lang === 'sql' ? highlightSql(code) : code}</code>
    </pre>
  );
}

function Fence({ node }: { node: HastNode }) {
  const codeEl = node.children?.find((c) => c.tagName === 'code');
  if (!codeEl) return <pre />;
  const cls = (codeEl.properties?.className as string[] | undefined)?.[0] ?? '';
  const lang = cls.replace('language-', '');
  const meta = parseMeta(codeEl.data?.meta);
  const text = hastText(codeEl).replace(/\n$/, '');

  if (lang === 'sql' && meta.run) {
    return <Playground initialSql={text} dataset={typeof meta.db === 'string' ? meta.db : 'bookstore'} />;
  }
  if (lang === 'exercise') {
    const found = findExercise(text.trim());
    if (!found) return <div className="rounded bg-rose-100 p-2 text-rose-800">Unknown exercise: {text}</div>;
    return <ExerciseRunner exercise={found.exercise} />;
  }
  if (lang === 'widget') {
    const [name, ...rest] = text.split('\n');
    let props: Record<string, unknown>;
    try {
      props = rest.join('\n').trim() ? JSON.parse(rest.join('\n')) : {};
    } catch {
      return <div className="rounded bg-rose-100 p-2 text-rose-800">Bad widget props for {name}</div>;
    }
    return <Widget name={name.trim()} props={props} />;
  }
  return <CodeBlock code={text} lang={lang} />;
}

function heading(Tag: 'h2' | 'h3') {
  return function H({ children }: { children?: ReactNode }) {
    const id = slugify(textOf(children));
    return (
      <Tag id={id} className="group">
        {children}
        <a href={`#${id}`} className="ml-2 font-normal text-zinc-300 no-underline opacity-0 group-hover:opacity-100" aria-hidden>
          #
        </a>
      </Tag>
    );
  };
}

interface Props {
  source: string;
  /** Tighter spacing (hints, feedback, quiz explanations). */
  compact?: boolean;
  /** Render paragraphs as inline spans. */
  inline?: boolean;
}

export function Markdown({ source, compact, inline }: Props) {
  const components: Components = {
    pre: ({ node }) => <Fence node={node as unknown as HastNode} />,
    blockquote: ({ node, children }) => {
      const kind = (node?.properties?.dataCallout as string | undefined) ?? '';
      const c = CALLOUTS[kind];
      if (!c) return <blockquote>{children}</blockquote>;
      return (
        <aside className={`not-prose my-5 rounded-r-lg border-l-4 px-4 py-3 text-[15px] leading-relaxed ${c.cls}`} data-callout={kind}>
          <div className="callout-label mb-1 flex items-center gap-1.5 text-sm font-semibold">
            {c.icon} {c.label}
          </div>
          <div className="lesson-prose compact text-[15px]">{children}</div>
        </aside>
      );
    },
    h2: heading('h2'),
    h3: heading('h3'),
    table: ({ children }) => (
      <div className="overflow-x-auto scrollbar-thin">
        <table>{children}</table>
      </div>
    ),
    a: ({ href, children }) => (
      <a href={href} target={href?.startsWith('http') ? '_blank' : undefined} rel="noreferrer">
        {children}
      </a>
    ),
    ...(inline ? { p: ({ children }) => <span>{children}</span> } : {}),
  };
  return (
    <div className={compact ? 'lesson-prose compact' : 'lesson-prose'} style={inline ? { display: 'inline' } : undefined}>
      <ReactMarkdown remarkPlugins={[remarkGfm, remarkCallouts]} components={components}>
        {source}
      </ReactMarkdown>
    </div>
  );
}
