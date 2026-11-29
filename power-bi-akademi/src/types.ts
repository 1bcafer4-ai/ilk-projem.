import type { LucideIcon } from 'lucide-react';
import type { ComponentType } from 'react';

export type Level = 'Başlangıç' | 'Orta' | 'İleri';

export interface LessonMeta {
  id: string;
  moduleId: string;
  title: string;
  summary: string;
  minutes: number;
  /** A lesson has content only when a component is registered for it in lessons/registry. */
}

export interface ModuleMeta {
  id: string;
  order: number;
  title: string;
  description: string;
  level: Level;
  icon: LucideIcon;
  lessons: LessonMeta[];
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  answer: number;
  explanation: string;
}

/** The seven parts every lesson is built from. */
export interface LessonContent {
  theory: ComponentType;
  visual: ComponentType;
  mechanism: ComponentType;
  example: ComponentType;
  practice: ComponentType;
  quiz: QuizQuestion[];
}

export type ActivityKind = 'lesson-start' | 'lesson-complete' | 'quiz' | 'lab';

export interface Activity {
  kind: ActivityKind;
  label: string;
  at: number;
}

export interface QuizResult {
  correct: number;
  total: number;
  wrongIds: string[];
  at: number;
}

export interface ProgressState {
  completedLessons: string[];
  quizResults: Record<string, QuizResult>;
  lastLessonId: string | null;
  /** Seconds spent per lesson page. */
  timeByLesson: Record<string, number>;
  activities: Activity[];
  dailyAnswered: Record<string, number>;
}
