import { lazy, Suspense, type ComponentType } from 'react';
import type { WidgetName } from './names';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const WIDGETS: Record<WidgetName, ComponentType<any>> = {
  'execution-order': lazy(() => import('./ExecutionOrder')),
  'query-anatomy': lazy(() => import('./QueryAnatomy')),
  'null-logic': lazy(() => import('./NullLogic')),
  'er-diagram': lazy(() => import('./ErDiagram')),
  'join-visualizer': lazy(() => import('./JoinVisualizer')),
  'set-ops': lazy(() => import('./SetOps')),
  'group-by': lazy(() => import('./GroupBy')),
  'recursive-cte': lazy(() => import('./RecursiveCte')),
  'window-frame': lazy(() => import('./WindowFrame')),
  'query-plan': lazy(() => import('./QueryPlan')),
};

export function Widget({ name, props }: { name: string; props: Record<string, unknown> }) {
  const C = WIDGETS[name as WidgetName];
  if (!C) return <div className="rounded bg-rose-100 p-2 text-rose-800">Unknown widget: {name}</div>;
  return (
    <Suspense fallback={<div className="my-6 h-40 animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-900" />}>
      <C {...props} />
    </Suspense>
  );
}
