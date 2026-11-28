import { useEffect, useState } from 'react';

/** Step state with optional auto-advance. */
export function usePlayer(max: number, intervalMs = 1600) {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    if (step >= max) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => setStep((s) => Math.min(max, s + 1)), intervalMs);
    return () => clearTimeout(t);
  }, [playing, step, max, intervalMs]);
  return {
    step,
    setStep: (n: number) => {
      setPlaying(false);
      setStep(n);
    },
    playing,
    setPlaying: (p: boolean) => {
      if (p && step >= max) setStep(0);
      setPlaying(p);
    },
  };
}
