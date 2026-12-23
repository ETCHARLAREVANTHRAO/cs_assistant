import { api } from './api';

export type GuideMode = 'stack' | 'docs' | 'paper';

export async function generateTechnologyGuide(mode: GuideMode, material: string, goal: string) {
  const { data } = await api.post<{ answer: string }>('/technology-workbench/guide', {
    mode,
    material,
    goal,
  }, { timeout: 55_000 });
  return data.answer;
}
