import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api';

type Decision = 'resolved' | 'dismissed' | 'removed';
type Report = {
  id: string;
  kind: 'post' | 'comment' | 'message';
  reporter_id: string;
  reason: string;
  status: 'pending' | Decision;
  created_at: string;
  snapshot: {
    title?: string;
    content?: string;
    text?: string;
    author?: string;
    author_id?: string;
    sender?: string;
    created_at?: string;
  };
};
type Queue = { reports: Report[] };

export default function ReportQueue() {
  const [reports, setReports] = useState<Report[]>([]);
  const [history, setHistory] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async (signal?: AbortSignal) => {
    setError('');
    setLoading(true);
    try {
      const { data } = await api.get<Queue>('/feed/admin/reports', { signal });
      if (!signal?.aborted) setReports(data.reports);
    } catch {
      if (!signal?.aborted) setError('Could not load community reports. Try refreshing.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  async function review(report: Report, status: Decision) {
    if (status === 'removed' && !window.confirm(`Remove this ${report.kind} from the community? This cannot be undone.`)) return;
    setBusy(report.id);
    setError('');
    try {
      const { data } = await api.post<Queue>(`/feed/admin/reports/${encodeURIComponent(report.id)}/review`, { status });
      setReports(data.reports);
    } catch {
      setError('Could not finish the review. Refresh to check the current status.');
    } finally {
      setBusy('');
    }
  }

  const pending = reports.filter(item => item.status === 'pending');
  const shown = history ? reports.filter(item => item.status !== 'pending') : pending;
  const button = 'rounded-lg border border-border px-3 py-2 text-sm font-semibold hover:bg-indigo-500/10 disabled:opacity-50';
  return (
    <section className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-soft" aria-label="Community reports">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold">Community reports</h2>
        <div className="flex flex-wrap gap-2">
          <button className={button} disabled={loading || !!busy} onClick={() => void load()}>Refresh reports</button>
          <button className={button} aria-pressed={history} onClick={() => setHistory(!history)}>
            {history ? `Pending (${pending.length})` : 'Review history'}
          </button>
        </div>
      </div>
      {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
      {loading ? <p role="status">Loading reports…</p> : !error && !shown.length && (
        <p className="text-sm text-text-muted">{history ? 'No reports reviewed yet.' : 'No reports awaiting review.'}</p>
      )}
      {shown.map(report => {
        const item = report.snapshot;
        return (
          <article key={report.id} className="space-y-3 border-t border-border pt-4 text-sm [overflow-wrap:anywhere]">
            <div className="flex flex-wrap justify-between gap-2 font-semibold">
              <span className="capitalize">{report.kind} · {report.status}</span>
              <time dateTime={report.created_at} className="font-normal text-text-muted">{new Date(report.created_at).toLocaleString()}</time>
            </div>
            <p><strong>Reported by {report.reporter_id}</strong> · {report.reason}</p>
            <blockquote className="rounded-lg bg-background p-4">
              <div className="mb-2 text-xs text-text-muted">{item.author || item.sender || item.author_id || 'Community source'}</div>
              {item.title && <h3 className="mb-1 font-bold">{item.title}</h3>}
              <p className="max-h-48 overflow-auto whitespace-pre-wrap">{item.text || item.content}</p>
            </blockquote>
            {report.status === 'pending' && (
              <div className="flex flex-wrap gap-2">
                {report.kind !== 'message' && (
                  <button disabled={!!busy || loading} className={button + ' text-rose-600'} onClick={() => review(report, 'removed')}>Remove {report.kind}</button>
                )}
                <button disabled={!!busy || loading} className={button} onClick={() => review(report, 'resolved')}>Mark resolved</button>
                <button disabled={!!busy || loading} className={button} onClick={() => review(report, 'dismissed')}>Dismiss</button>
              </div>
            )}
          </article>
        );
      })}
    </section>
  );
}
