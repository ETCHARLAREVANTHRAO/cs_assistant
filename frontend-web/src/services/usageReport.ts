export interface UsageDay {
  date: string;
  chat: number;
  doubts: number;
  pyq: number;
  tools: number;
  documents: number;
  quizzes: number;
  mocks: number;
}

export interface UsageReport {
  today: string;
  monthly: { used: number; limit: number };
  days: UsageDay[];
}

export const ranges = ['Last 30 Days', 'This Week', 'All Time'] as const;
export type UsageRange = typeof ranges[number];

export function tokenCount(day: Pick<UsageDay, 'chat' | 'doubts' | 'pyq' | 'tools'>) {
  return day.chat + day.doubts + day.pyq + day.tools;
}

export function usageForRange(report: UsageReport, range: UsageRange) {
  const start = new Date(report.today + 'T00:00:00Z');
  const daysBack = range === 'This Week' ? (start.getUTCDay() + 6) % 7 : 29;
  start.setUTCDate(start.getUTCDate() - daysBack);
  const from = range === 'All Time' ? report.days[0]?.date ?? report.today : start.toISOString().slice(0, 10);
  const days = report.days.filter(day => day.date >= from && day.date <= report.today);
  const totals = { chat: 0, doubts: 0, pyq: 0, tools: 0, documents: 0, quizzes: 0, mocks: 0 };
  for (const day of days) {
    for (const key of Object.keys(totals) as (keyof typeof totals)[]) totals[key] += day[key];
  }
  return { from, days, totals, tokens: tokenCount(totals) };
}

export function usageCsv(days: UsageDay[]) {
  const rows = days.map(day => [
    day.date, tokenCount(day), day.chat, day.doubts, day.pyq, day.tools,
    day.documents, day.quizzes, day.mocks,
  ].join(','));
  return [
    'Date (UTC),Tokens Used,Chat Tokens,Doubt Tokens,PYQ Tokens,Tool Tokens,Documents,Quizzes,Mock Tests',
    ...rows,
  ].join('\r\n') + '\r\n';
}
