import { isAxiosError } from 'axios';
import { api } from './api';

export interface RepoFile {
  path: string;
  url: string;
  role: string;
  size: number;
  can_focus: boolean;
}

export interface RepositoryReport {
  name: string;
  url: string;
  description: string | null;
  default_branch: string;
  revision: string;
  commit: string;
  stars: number;
  forks: number;
  license: string | null;
  updated_at: string | null;
  archived: boolean;
  languages: Record<string, number>;
  workspaces: string[];
  file_count: number;
  tree_truncated: boolean;
  reading_order: RepoFile[];
  files: RepoFile[];
  readme: RepoFile | null;
  readme_excerpt: string | null;
  issues: { number: number; title: string; url: string; labels: string[] }[];
  notices: string[];
}

export interface RepositoryAnswer {
  answer: string;
  sources: RepoFile[];
}

export async function analyzeRepository(repository: string, ref: string) {
  const { data } = await api.post<RepositoryReport>('/github/analyze', {
    repository,
    ref: ref || null,
  }, { timeout: 65_000 });
  return data;
}

export async function askRepository(report: RepositoryReport, question: string, focusPath: string | null) {
  const { data } = await api.post<RepositoryAnswer>('/github/ask', {
    repository: report.name,
    commit: report.commit,
    question,
    focus_path: focusPath,
  }, { timeout: 110_000 });
  return data;
}

export function repositoryError(error: unknown, fallback: string) {
  if (isAxiosError(error)) {
    const detail = error.response?.data?.detail;
    if (typeof detail === 'string') return detail;
    if (error.code === 'ECONNABORTED') return 'The request timed out. Try again.';
  }
  return fallback;
}
