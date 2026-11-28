import { STEPS, type Step } from '../../content/registry';
import type { Chapter } from '../../content/types';
import { QUIZ_PASS, useProgress } from '../../store/progress';

export function useIsDone() {
  const { completedLessons, solved, quizBest } = useProgress();
  return (step: Step) =>
    step.kind === 'lesson'
      ? !!completedLessons[step.key]
      : step.kind === 'challenge'
        ? !!solved[step.key]
        : (quizBest[step.chapter.slug] ?? 0) >= QUIZ_PASS;
}

export function useCourseCompletion() {
  const isDone = useIsDone();
  return { done: STEPS.filter(isDone).length, total: STEPS.length };
}

export function useChapterCompletion() {
  const isDone = useIsDone();
  return (chapter: Chapter) => {
    const steps = STEPS.filter((s) => s.chapter.slug === chapter.slug);
    return { done: steps.filter(isDone).length, total: steps.length };
  };
}
