import { api } from './api';

interface LessonLink {
  id: string;
  title: string;
}

interface LessonSummary extends LessonLink {
  description: string;
  level: 'Foundations' | 'Applied' | 'Advanced';
  minutes: number;
}

export interface CourseSummary {
  id: string;
  domain: string;
  title: string;
  description: string;
  modules: { id: string; title: string; lessons: LessonSummary[] }[];
}

export interface LessonDetail extends LessonSummary {
  course_title: string;
  module_title: string;
  markdown: string;
  outcomes: string[];
  prerequisite_lessons: LessonLink[];
  previous_lesson: LessonLink | null;
  next_lesson: LessonLink | null;
  practice: { task: string; hint: string | null; solution: string };
  checkpoint: { question: string; choices: string[]; correct_index: number; explanation: string };
  references: { title: string; url: string }[];
}

function lessonPath(id: string) {
  return id.split(':').map(encodeURIComponent).join('/');
}

export function lessonUrl(id: string) {
  return `/learning/lessons/${lessonPath(id)}`;
}

export async function listLearningCourses(signal?: AbortSignal, q = '') {
  const { data } = await api.get<CourseSummary[]>('/learning/library', { signal, params: q ? { q } : undefined });
  return data;
}

export async function getLearningLesson(id: string, signal?: AbortSignal) {
  const { data } = await api.get<LessonDetail>(`/learning/library/${lessonPath(id)}`, { signal });
  return data;
}
