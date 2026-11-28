import { CheckCircle2, Circle, Code2, ListChecks } from 'lucide-react';

export function StatusIcon({ done, kind }: { done: boolean; kind: 'lesson' | 'challenge' | 'quiz' }) {
  if (done) return <CheckCircle2 size={15} className="shrink-0 text-accent-600 dark:text-accent-400" aria-label="complete" />;
  if (kind === 'challenge') return <Code2 size={15} className="shrink-0 text-zinc-400" />;
  if (kind === 'quiz') return <ListChecks size={15} className="shrink-0 text-zinc-400" />;
  return <Circle size={15} className="shrink-0 text-zinc-300 dark:text-zinc-600" />;
}
