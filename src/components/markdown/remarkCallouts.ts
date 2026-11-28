/** Turns `> [!TIP] ...` blockquotes into callouts (adds data-callout on the <blockquote>). */
type Node = { type: string; value?: string; children?: Node[]; data?: Record<string, unknown> };

export function remarkCallouts() {
  return (tree: Node) => {
    const walk = (node: Node) => {
      if (node.type === 'blockquote') {
        const p = node.children?.[0];
        const t = p?.type === 'paragraph' ? p.children?.[0] : undefined;
        const m = t?.type === 'text' ? t.value?.match(/^\[!(TIP|NOTE|WARNING|DIALECT|INFO|PERF|KEY)\][ \t]*\n?/i) : null;
        if (m && t) {
          t.value = t.value!.slice(m[0].length);
          node.data = { ...(node.data ?? {}), hProperties: { 'data-callout': m[1].toLowerCase() } };
        }
      }
      node.children?.forEach(walk);
    };
    walk(tree);
  };
}
