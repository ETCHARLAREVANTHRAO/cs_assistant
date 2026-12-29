import { useState } from 'react';
import { Link } from 'react-router-dom';
import Layout from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { getUsageMetrics, useUserMetrics } from '../services/metrics';
import { ranges, tokenCount, usageCsv, usageForRange, type UsageDay, type UsageRange } from '../services/usageReport';

function exportReport(days: UsageDay[], from: string, today: string) {
  const url = URL.createObjectURL(new Blob([usageCsv(days)], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `usage-${from}-to-${today}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function UsageDashboard() {
  const { currentUser } = useAuth();
  const [range, setRange] = useState<UsageRange>('Last 30 Days');
  const report = useUserMetrics(currentUser?.uid, getUsageMetrics);
  const card = 'bg-surface rounded-xl p-5 shadow-soft border border-border';

  if (!report) {
    return (
      <Layout activePage="usage" title="Usage Dashboard">
        <p role="status" className="p-5 text-text-muted">
          {report === null ? 'Could not load usage. Refresh to try again.' : 'Loading usage…'}
        </p>
      </Layout>
    );
  }

  const { from, days, totals, tokens } = usageForRange(report, range);
  const peak = Math.max(0, ...days.map(tokenCount));
  const metrics = [
    ['Tokens Used', tokens, 'memory', 'Reported by AI providers'],
    ['Documents', totals.documents, 'library_books', 'Files still in your library by upload date'],
    ['Quizzes', totals.quizzes, 'task_alt', 'Submitted practice and daily sets'],
    ['Mock Tests', totals.mocks, 'timer', 'Submitted full papers'],
  ] as const;
  const breakdown = [
    ['Chat', totals.chat],
    ['Doubts', totals.doubts],
    ['PYQ explanations', totals.pyq],
    ['Other AI tools', totals.tools],
  ] as const;

  return (
    <Layout activePage="usage" title="Usage Dashboard">
      <div className="max-w-container-max mx-auto w-full px-4 md:px-gutter pb-24 space-y-6">
        <div className="flex flex-wrap gap-4 justify-between items-center">
          <div>
            <h2 className="text-xl font-bold text-text-primary">Usage Overview</h2>
            <p className="text-text-muted text-sm mt-1">{from} to {report.today} (UTC)</p>
          </div>
          <select aria-label="Usage period" value={range} onChange={(event) => setRange(event.target.value as UsageRange)}
            className="bg-surface-container rounded-lg text-sm text-text-primary py-2 pl-3 pr-8">
            {ranges.map(option => <option key={option}>{option}</option>)}
          </select>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {metrics.map(([label, value, icon, detail]) => (
            <section key={label} className={card}>
              <span aria-hidden="true" className="material-symbols-outlined text-primary">{icon}</span>
              <h3 className="text-sm text-text-muted">{label}</h3>
              <p className="text-2xl font-bold text-text-primary tabular-nums">{value.toLocaleString()}</p>
              <p className="text-xs text-text-muted mt-1">{detail}</p>
            </section>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <section className={card + ' lg:col-span-2 min-w-0'}>
            <h3 className="font-bold text-text-primary">Usage Over Time</h3>
            <p className="text-sm text-text-muted mt-1">Tokens by active day · {range}</p>
            {peak > 0 ? (
              <div className="overflow-x-auto mt-4" tabIndex={0} aria-label="Daily token usage">
                <div className="flex items-end gap-2">
                  {days.filter(day => tokenCount(day) > 0).map(day => (
                    <div key={day.date} className="min-w-20 flex-1 text-center text-xs text-text-muted">
                      <div className="h-48 flex flex-col justify-end items-center gap-1">
                        <span>{tokenCount(day).toLocaleString()}</span>
                        <div className="bg-primary rounded-t-md w-3/4 max-w-16 min-h-px"
                          style={{ height: `${tokenCount(day) / peak * 85}%` }} />
                      </div>
                      <div className="border-t border-border pt-2">{day.date}</div>
                    </div>
                  ))}
                </div>
              </div>
            ) : <p className="py-12 text-sm text-text-muted">No daily token usage recorded in this period.</p>}
          </section>
          <section className={card}>
            <h3 className="font-bold text-text-primary">Feature Breakdown</h3>
            <p className="text-sm text-text-muted mb-5">Share of recorded tokens</p>
            {breakdown.map(([label, count]) => {
              const percent = tokens ? count / tokens * 100 : 0;
              return (
                <div key={label} className="mb-4">
                  <div className="flex justify-between gap-2 text-sm text-text-primary">
                    <span>{label}</span>
                    <span>{count.toLocaleString()} · {percent.toFixed(1)}%</span>
                  </div>
                  <div className="mt-1 h-1.5 bg-surface-container rounded-full">
                    <div className="bg-primary h-full rounded-full" style={{ width: `${percent}%` }} />
                  </div>
                </div>
              );
            })}
            <button type="button" onClick={() => exportReport(days, from, report.today)}
              className="w-full py-2 px-3 bg-primary text-on-primary text-sm font-semibold rounded-lg">
              Export Detailed Report
            </button>
          </section>
        </div>
        <div className="text-sm text-text-muted space-y-2">
          <p>Daily totals include usage recorded since tracking began. Earlier tokens count toward the monthly quota.</p>
          <p>This month (UTC) · {report.monthly.used.toLocaleString()} of {report.monthly.limit.toLocaleString()} tokens used.{' '}
            <Link className="text-primary font-semibold" to="/billing">Manage plan</Link>
          </p>
        </div>
      </div>
    </Layout>
  );
}
