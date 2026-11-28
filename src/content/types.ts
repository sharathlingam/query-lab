import type { Check } from '../engine/types';

export type Difficulty = 'easy' | 'medium' | 'hard';

export interface Exercise {
  /** Globally unique, kebab-case, prefixed with the chapter number, e.g. `c2-projection`. */
  id: string;
  title: string;
  /** Markdown task description. */
  prompt: string;
  dataset: string;
  /** Extra SQL run on top of the dataset before both learner and solution SQL. */
  setup?: string;
  /** Pre-filled editor content. */
  starter?: string;
  /** Reference solution. Its output (or resulting state) is the answer key. */
  solution: string;
  check: Check;
  /** Three hints, from gentle nudge to near-solution. */
  hints: [string, string, string];
  /** Markdown shown after solving: why the solution works, alternatives, pitfalls. */
  explanation: string;
  difficulty: Difficulty;
  /** Plausible wrong answers. The content test asserts every one of these FAILS grading. */
  wrongAnswers?: string[];
}

export interface QuizQuestion {
  id: string;
  /** Markdown; may include ```sql blocks. */
  prompt: string;
  options: string[];
  /** Index of the correct option, or array of indexes for "select all that apply". */
  answer: number | number[];
  explanation: string;
}

export interface Lesson {
  slug: string;
  title: string;
  minutes: number;
  /** Markdown body. */
  body: string;
}

export interface Chapter {
  slug: string;
  number: number;
  title: string;
  summary: string;
  /** Exercises embedded inside lessons via ```exercise fences. */
  exercises: Exercise[];
  lessons: Lesson[];
  challenges: Exercise[];
  quiz: QuizQuestion[];
}
