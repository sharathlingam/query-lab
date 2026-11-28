import { beforeAll, expect, it } from 'vitest';
import { REFERENCE } from '../src/content/reference';
import { Engine, runSql } from '../src/engine/core';
import { testEngine } from '../src/engine/testEngine';

let engine: Engine;
beforeAll(async () => {
  engine = await testEngine();
});

for (const section of REFERENCE) {
  for (const entry of section.entries.filter((e) => e.example)) {
    it(`reference example runs: ${section.title} / ${entry.name}`, () => {
      const out = runSql(engine.open(entry.db ?? 'bookstore'), entry.example!);
      expect(out.error ?? null, entry.example).toBeNull();
    });
  }
}
