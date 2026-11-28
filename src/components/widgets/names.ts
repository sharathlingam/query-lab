/** Widget names usable in ```widget fences. Kept separate from the components so Node tests can import it. */
export const WIDGET_NAMES = [
  'execution-order',
  'query-anatomy',
  'null-logic',
  'er-diagram',
  'join-visualizer',
  'set-ops',
  'group-by',
  'recursive-cte',
  'window-frame',
  'query-plan',
] as const;

export type WidgetName = (typeof WIDGET_NAMES)[number];
