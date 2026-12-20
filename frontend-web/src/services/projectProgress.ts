import { projects, type StudioProject } from './projectCatalog';

export const projectStorageKey = (uid?: string) => `cs-assistant-projects-v1:${uid ?? ''}`;

export interface MilestoneProgress {
  checks: number[];
  notes: string;
}

export type Progress = Record<string, Record<string, MilestoneProgress>>;

export function readProgress(key: string): Progress {
  try {
    const data = JSON.parse(window.localStorage.getItem(key) ?? '{}') as Progress;
    const progress: Progress = {};
    for (const project of projects) {
      const milestones = data?.[project.id];
      if (!milestones) continue;
      progress[project.id] = {};
      for (const milestone of project.milestones) {
        const item = milestones[milestone.id];
        if (!item) continue;
        const checks = Array.isArray(item.checks)
          ? [...new Set(item.checks.filter((index) => Number.isInteger(index) && index >= 0 && index < milestone.checks.length))]
          : [];
        progress[project.id][milestone.id] = { checks, notes: typeof item.notes === 'string' ? item.notes : '' };
      }
    }
    return progress;
  } catch {
    return {};
  }
}

export function completeCount(project: StudioProject, progress: Progress) {
  return project.milestones.filter((milestone) => progress[project.id]?.[milestone.id]?.checks.length === milestone.checks.length).length;
}

