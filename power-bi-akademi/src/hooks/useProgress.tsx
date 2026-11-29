import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ALL_LESSONS, MODULES } from '../data/modules';
import { readJson, writeJson } from '../lib/storage';
import type { Activity, ActivityKind, ProgressState, QuizResult } from '../types';

const KEY = 'pbi-akademi-progress-v1';
const EMPTY: ProgressState = {
  completedLessons: [], quizResults: {}, lastLessonId: null, timeByLesson: {}, activities: [], dailyAnswered: {},
};

interface ProgressApi {
  state: ProgressState;
  isCompleted: (lessonId: string) => boolean;
  toggleComplete: (lessonId: string, label: string) => void;
  startLesson: (lessonId: string, label: string) => void;
  addTime: (lessonId: string, seconds: number) => void;
  saveQuiz: (quizId: string, result: Omit<QuizResult, 'at'>, label: string) => void;
  logActivity: (kind: ActivityKind, label: string) => void;
  answerDaily: (dayKey: string, choice: number) => void;
  reset: () => void;
  totalSeconds: number;
  overallPct: number;
  modulePct: (moduleId: string) => number;
}

const Ctx = createContext<ProgressApi | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ProgressState>(() => readJson(KEY, EMPTY));

  useEffect(() => writeJson(KEY, state), [state]);

  const pushActivity = (s: ProgressState, kind: ActivityKind, label: string): Activity[] =>
    [{ kind, label, at: Date.now() }, ...s.activities].slice(0, 30);

  const logActivity = useCallback((kind: ActivityKind, label: string) => {
    setState((s) => ({ ...s, activities: pushActivity(s, kind, label) }));
  }, []);

  const toggleComplete = useCallback((lessonId: string, label: string) => {
    setState((s) => {
      const done = s.completedLessons.includes(lessonId);
      return {
        ...s,
        completedLessons: done ? s.completedLessons.filter((id) => id !== lessonId) : [...s.completedLessons, lessonId],
        activities: done ? s.activities : pushActivity(s, 'lesson-complete', label),
      };
    });
  }, []);

  const startLesson = useCallback((lessonId: string, label: string) => {
    setState((s) => {
      if (s.lastLessonId === lessonId && s.activities[0]?.label === label) return s;
      return { ...s, lastLessonId: lessonId, activities: pushActivity(s, 'lesson-start', label) };
    });
  }, []);

  const addTime = useCallback((lessonId: string, seconds: number) => {
    setState((s) => ({ ...s, timeByLesson: { ...s.timeByLesson, [lessonId]: (s.timeByLesson[lessonId] ?? 0) + seconds } }));
  }, []);

  const saveQuiz = useCallback((quizId: string, result: Omit<QuizResult, 'at'>, label: string) => {
    setState((s) => {
      const prev = s.quizResults[quizId];
      // Keep the best score, but always store the latest wrong answers so they can be retried.
      const best = prev && prev.correct > result.correct ? prev.correct : result.correct;
      return {
        ...s,
        quizResults: { ...s.quizResults, [quizId]: { ...result, correct: best, at: Date.now() } },
        activities: pushActivity(s, 'quiz', `${label}: ${result.correct}/${result.total}`),
      };
    });
  }, []);

  const answerDaily = useCallback((dayKey: string, choice: number) => {
    setState((s) => ({ ...s, dailyAnswered: { ...s.dailyAnswered, [dayKey]: choice } }));
  }, []);

  const reset = useCallback(() => setState(EMPTY), []);

  const api = useMemo<ProgressApi>(() => {
    const totalSeconds = Object.values(state.timeByLesson).reduce((a, b) => a + b, 0);
    const valid = state.completedLessons.filter((id) => ALL_LESSONS.some((l) => l.id === id));
    return {
      state,
      isCompleted: (id) => state.completedLessons.includes(id),
      toggleComplete, startLesson, addTime, saveQuiz, logActivity, answerDaily, reset,
      totalSeconds,
      overallPct: ALL_LESSONS.length ? valid.length / ALL_LESSONS.length : 0,
      modulePct: (moduleId) => {
        const m = MODULES.find((x) => x.id === moduleId);
        if (!m) return 0;
        return m.lessons.filter((l) => state.completedLessons.includes(l.id)).length / m.lessons.length;
      },
    };
  }, [state, toggleComplete, startLesson, addTime, saveQuiz, logActivity, answerDaily, reset]);

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useProgress() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useProgress must be used inside ProgressProvider');
  return v;
}

/** Counts seconds while the tab is visible and flushes them every 15 s and on unmount. */
export function useStudyTimer(lessonId: string) {
  const { addTime } = useProgress();
  useEffect(() => {
    let pending = 0;
    const tick = window.setInterval(() => {
      if (document.visibilityState === 'visible') pending += 1;
      if (pending >= 15) { addTime(lessonId, pending); pending = 0; }
    }, 1000);
    return () => { window.clearInterval(tick); if (pending) addTime(lessonId, pending); };
  }, [lessonId, addTime]);
}
