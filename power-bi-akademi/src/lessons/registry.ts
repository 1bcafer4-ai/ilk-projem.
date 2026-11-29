import type { LessonContent } from '../types';
import { powerBiNedir } from './m1/PowerBiNedir';
import { desktopService } from './m1/DesktopService';
import { arayuz } from './m1/Arayuz';

/**
 * Lesson id → content. To publish a new lesson, write its LessonContent and add one line here;
 * every page (journey, lesson list, detail) picks it up automatically.
 */
export const LESSON_CONTENT: Record<string, LessonContent> = {
  'm1-nedir': powerBiNedir,
  'm1-desktop-service': desktopService,
  'm1-arayuz': arayuz,
};

export const hasContent = (lessonId: string) => lessonId in LESSON_CONTENT;
