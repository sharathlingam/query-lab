import { create } from 'zustand';
import { persist } from 'zustand/middleware';

const today = () => new Date().toISOString().slice(0, 10);

interface ProgressState {
  completedLessons: Record<string, string>; // key -> ISO date
  solved: Record<string, string>; // exercise id -> ISO date
  quizBest: Record<string, number>; // chapter slug -> best score 0..1
  drafts: Record<string, string>; // editor key -> sql
  notes: Record<string, string>; // lesson key -> markdown
  lastVisited?: string; // path
  activeDays: string[]; // ISO dates with activity, for the streak
  completeLesson: (key: string) => void;
  markSolved: (id: string) => void;
  recordQuiz: (chapter: string, score: number) => void;
  saveDraft: (key: string, sql: string) => void;
  saveNote: (key: string, text: string) => void;
  visit: (path: string) => void;
  reset: () => void;
}

const touch = (days: string[]) => (days.includes(today()) ? days : [...days, today()].slice(-400));

export const useProgress = create<ProgressState>()(
  persist(
    (set) => ({
      completedLessons: {},
      solved: {},
      quizBest: {},
      drafts: {},
      notes: {},
      activeDays: [],
      completeLesson: (key) =>
        set((s) => (s.completedLessons[key] ? s : { completedLessons: { ...s.completedLessons, [key]: today() }, activeDays: touch(s.activeDays) })),
      markSolved: (id) =>
        set((s) => (s.solved[id] ? s : { solved: { ...s.solved, [id]: today() }, activeDays: touch(s.activeDays) })),
      recordQuiz: (chapter, score) =>
        set((s) => ({ quizBest: { ...s.quizBest, [chapter]: Math.max(score, s.quizBest[chapter] ?? 0) }, activeDays: touch(s.activeDays) })),
      saveDraft: (key, sql) => set((s) => ({ drafts: { ...s.drafts, [key]: sql } })),
      saveNote: (key, text) => set((s) => ({ notes: { ...s.notes, [key]: text } })),
      visit: (path) => set({ lastVisited: path }),
      reset: () => set({ completedLessons: {}, solved: {}, quizBest: {}, drafts: {}, notes: {}, lastVisited: undefined, activeDays: [] }),
    }),
    { name: 'ql-progress', version: 1 },
  ),
);

/** Consecutive days (ending today or yesterday) with any activity. */
export function streak(days: string[]): number {
  const set = new Set(days);
  const d = new Date();
  if (!set.has(d.toISOString().slice(0, 10))) d.setUTCDate(d.getUTCDate() - 1);
  let n = 0;
  while (set.has(d.toISOString().slice(0, 10))) {
    n++;
    d.setUTCDate(d.getUTCDate() - 1);
  }
  return n;
}

export const QUIZ_PASS = 0.7;
