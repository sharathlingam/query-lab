import { COURSE } from './course';
import type { Chapter, Exercise, Lesson } from './types';

const exerciseIndex = new Map<string, { exercise: Exercise; chapter: Chapter; inline: boolean }>();
for (const chapter of COURSE) {
  for (const exercise of chapter.exercises) exerciseIndex.set(exercise.id, { exercise, chapter, inline: true });
  for (const exercise of chapter.challenges) exerciseIndex.set(exercise.id, { exercise, chapter, inline: false });
}

export const findExercise = (id: string) => exerciseIndex.get(id);
export const findChapter = (slug: string | undefined) => COURSE.find((c) => c.slug === slug);

export function findLesson(chapterSlug?: string, lessonSlug?: string): { chapter: Chapter; lesson: Lesson; index: number } | undefined {
  const chapter = findChapter(chapterSlug);
  if (!chapter) return undefined;
  const index = chapter.lessons.findIndex((l) => l.slug === lessonSlug);
  return index === -1 ? undefined : { chapter, lesson: chapter.lessons[index], index };
}

export const lessonKey = (chapter: string, lesson: string) => `${chapter}/${lesson}`;

/** Flat reading order of every step in the course (lessons, then challenges, then quiz per chapter). */
export type Step =
  | { kind: 'lesson'; chapter: Chapter; lesson: Lesson; path: string; key: string }
  | { kind: 'challenge'; chapter: Chapter; exercise: Exercise; path: string; key: string }
  | { kind: 'quiz'; chapter: Chapter; path: string; key: string };

export const STEPS: Step[] = COURSE.flatMap((chapter) => [
  ...chapter.lessons.map<Step>((lesson) => ({
    kind: 'lesson',
    chapter,
    lesson,
    path: `/learn/${chapter.slug}/${lesson.slug}`,
    key: lessonKey(chapter.slug, lesson.slug),
  })),
  ...(chapter.quiz.length
    ? [{ kind: 'quiz', chapter, path: `/learn/${chapter.slug}/quiz`, key: `quiz:${chapter.slug}` } as Step]
    : []),
  ...chapter.challenges.map<Step>((exercise) => ({
    kind: 'challenge',
    chapter,
    exercise,
    path: `/learn/${chapter.slug}/challenge/${exercise.id}`,
    key: exercise.id,
  })),
]);

export function neighbours(path: string): { prev?: Step; next?: Step } {
  const i = STEPS.findIndex((s) => s.path === path);
  return { prev: STEPS[i - 1], next: i === -1 ? undefined : STEPS[i + 1] };
}

export const TOTALS = {
  lessons: COURSE.reduce((n, c) => n + c.lessons.length, 0),
  challenges: COURSE.reduce((n, c) => n + c.challenges.length, 0),
  exercises: COURSE.reduce((n, c) => n + c.exercises.length, 0),
  quizQuestions: COURSE.reduce((n, c) => n + c.quiz.length, 0),
};
