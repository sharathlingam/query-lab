import type { RunOutput, StatementResult } from '../../engine/types';

export function lastResultOf(out: RunOutput): StatementResult | undefined {
  for (let i = out.statements.length - 1; i >= 0; i--) if (out.statements[i].isQuery) return out.statements[i];
  return undefined;
}
