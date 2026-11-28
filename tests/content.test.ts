/**
 * Validates every piece of course content against the real SQL engine:
 * runnable snippets run, solutions pass their own grader, wrong answers fail,
 * fences reference real exercises/widgets, quizzes are well-formed.
 *
 * Run one chapter:  pnpm vitest run tests/content.test.ts -t "joins"
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { COURSE } from '../src/content/course';
import type { Exercise } from '../src/content/types';
import { DATASETS } from '../src/data/datasets';
import { WIDGET_NAMES } from '../src/components/widgets/names';
import { Engine, lastResult, runSql } from '../src/engine/core';
import { grade } from '../src/engine/grade';
import { testEngine } from '../src/engine/testEngine';

let engine: Engine;
beforeAll(async () => {
  engine = await testEngine();
});

const FENCE = /```(\w+)([^\n]*)\n([\s\S]*?)```/g;
const datasetIds = new Set(DATASETS.map((d) => d.id));

function fences(body: string) {
  return [...body.matchAll(FENCE)].map((m) => ({ lang: m[1], meta: m[2].trim(), text: m[3] }));
}

function gradeAs(ex: Exercise, learnerSql: string) {
  return grade(engine, { dataset: ex.dataset, setup: ex.setup, solution: ex.solution, check: ex.check, learnerSql });
}

it('chapters are numbered 1..n with unique slugs', () => {
  expect(COURSE.map((c) => c.number)).toEqual(COURSE.map((_, i) => i + 1));
  expect(new Set(COURSE.map((c) => c.slug)).size).toBe(COURSE.length);
});

it('exercise and quiz ids are globally unique', () => {
  const ids = COURSE.flatMap((c) => [...c.exercises, ...c.challenges].map((e) => e.id));
  const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
  expect(dupes).toEqual([]);
  const qids = COURSE.flatMap((c) => c.quiz.map((q) => `${c.slug}:${q.id}`));
  expect(qids.filter((id, i) => qids.indexOf(id) !== i)).toEqual([]);
});

for (const chapter of COURSE) {
  describe(`chapter ${chapter.number}: ${chapter.slug}`, () => {
    it('has well-formed lessons', () => {
      expect(chapter.lessons.length).toBeGreaterThan(0);
      expect(new Set(chapter.lessons.map((l) => l.slug)).size).toBe(chapter.lessons.length);
      for (const l of chapter.lessons) {
        expect(l.minutes, l.slug).toBeGreaterThan(0);
        expect(l.body.trim().length, `${l.slug} body`).toBeGreaterThan(400);
        expect(l.body, `${l.slug} must not start with an H1 (the page renders the title)`).not.toMatch(/^#\s/m);
      }
    });

    for (const lesson of chapter.lessons) {
      it(`lesson "${lesson.slug}": every runnable snippet executes`, () => {
        const runnable = fences(lesson.body).filter((f) => f.lang === 'sql' && /\brun\b/.test(f.meta));
        expect(runnable.length, `${lesson.slug} needs at least one \`\`\`sql run block`).toBeGreaterThan(0);
        for (const f of runnable) {
          const db = /db=(\S+)/.exec(f.meta)?.[1] ?? 'bookstore';
          expect(datasetIds.has(db), `unknown db=${db}`).toBe(true);
          const out = runSql(engine.open(db), f.text);
          if (/\bexpect-error\b/.test(f.meta)) {
            expect(out.ok, `snippet marked expect-error should fail:\n${f.text}`).toBe(false);
          } else {
            expect(out.error ?? null, `snippet failed in ${lesson.slug}:\n${f.text}`).toBeNull();
          }
        }
      });

      it(`lesson "${lesson.slug}": exercise and widget fences resolve`, () => {
        for (const f of fences(lesson.body)) {
          if (f.lang === 'exercise') {
            const id = f.text.trim();
            expect(
              chapter.exercises.some((e) => e.id === id),
              `${lesson.slug} references exercise "${id}" which is not in this chapter's exercises[]`,
            ).toBe(true);
          }
          if (f.lang === 'widget') {
            const [name, ...rest] = f.text.split('\n');
            expect(WIDGET_NAMES as readonly string[], `unknown widget "${name.trim()}"`).toContain(name.trim());
            if (rest.join('').trim()) expect(() => JSON.parse(rest.join('\n'))).not.toThrow();
          }
        }
      });
    }

    it('every inline exercise is used by exactly one lesson', () => {
      const used = chapter.lessons.flatMap((l) => fences(l.body).filter((f) => f.lang === 'exercise').map((f) => f.text.trim()));
      for (const e of chapter.exercises) expect(used.filter((u) => u === e.id).length, `inline exercise ${e.id}`).toBe(1);
    });

    for (const ex of [...chapter.exercises, ...chapter.challenges]) {
      describe(`exercise ${ex.id}`, () => {
        it('is well-formed', () => {
          expect(ex.id).toMatch(new RegExp(`^c${chapter.number}-[a-z0-9-]+$`));
          expect(datasetIds.has(ex.dataset), `dataset ${ex.dataset}`).toBe(true);
          expect(ex.hints).toHaveLength(3);
          ex.hints.forEach((h) => expect(h.trim().length).toBeGreaterThan(5));
          expect(ex.prompt.trim().length).toBeGreaterThan(20);
          expect(ex.explanation.trim().length).toBeGreaterThan(20);
          if (ex.check.kind === 'state') expect(ex.check.probes.length).toBeGreaterThan(0);
          if (ex.check.kind === 'result' && ex.check.ordered) expect(ex.solution).toMatch(/ORDER\s+BY/i);
        });

        it('reference solution passes its own grader', () => {
          const r = gradeAs(ex, ex.solution);
          expect(r.details.join('\n') + (r.learner.error ?? ''), r.summary).toBe('');
          expect(r.passed).toBe(true);
          if (ex.check.kind === 'result') {
            const out = runSql(engine.open(ex.dataset, ex.setup), ex.solution);
            expect(lastResult(out)!.rows.length, 'solution should return at least one row').toBeGreaterThan(0);
          }
        });

        it('a do-nothing answer fails', () => {
          expect(gradeAs(ex, "SELECT 'nothing' AS placeholder;").passed).toBe(false);
          if (ex.starter?.trim()) expect(gradeAs(ex, ex.starter).passed, 'starter code must not already pass').toBe(false);
        });

        for (const [i, wrong] of (ex.wrongAnswers ?? []).entries()) {
          it(`wrong answer #${i + 1} fails`, () => {
            const r = gradeAs(ex, wrong);
            expect(r.passed, `this wrong answer passed:\n${wrong}`).toBe(false);
          });
        }
      });
    }

    it('quiz is well-formed', () => {
      for (const q of chapter.quiz) {
        expect(q.options.length, q.id).toBeGreaterThanOrEqual(2);
        const answers = Array.isArray(q.answer) ? q.answer : [q.answer];
        expect(answers.length, q.id).toBeGreaterThan(0);
        answers.forEach((a) => expect(a >= 0 && a < q.options.length, `${q.id} answer index ${a}`).toBe(true));
        expect(new Set(answers).size).toBe(answers.length);
        expect(q.explanation.trim().length, q.id).toBeGreaterThan(20);
        expect(new Set(q.options).size, `${q.id} duplicate options`).toBe(q.options.length);
      }
    });
  });
}
