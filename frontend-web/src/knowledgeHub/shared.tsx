import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';

export const base = '/api/v1/knowledge-hub';
export const home = '/learning';
export const cs = 'computer-science';
export const ai = 'artificial-intelligence';
export const explore = (domain = cs) => home + '?domain=' + encodeURIComponent(domain);
export const subjectUrl = (slug: string) => home + '?subject=' + encodeURIComponent(slug);
export const lesson = (slug: string, tab = '') => home + '?concept=' + encodeURIComponent(slug) + (tab ? '&tab=' + tab : '');
export const label = (slug: string) => slug.split('-').map(word => {
  if (['and', 'for', 'of'].includes(word)) return word;
  if (['ai', 'http', 'rest', 'sql', 'tcp'].includes(word)) return word.toUpperCase();
  if (word === 'apis') return 'APIs';
  return word[0]?.toUpperCase() + word.slice(1);
}).join(' ');

// The concept tabs and the playground browser must offer the same runnable tools.
export const playgrounds = [
  { slug: 'binary-search', title: 'Binary Search', visualize: true, lab: false },
  { slug: 'merge-sort', title: 'Merge Sort', visualize: true, lab: false },
  { slug: 'transformer-architecture', title: 'Transformer Architecture', visualize: true, lab: true },
  { slug: 'attention-mechanism', title: 'Attention Mechanism', visualize: true, lab: true },
  { slug: 'linear-regression', title: 'Linear Regression', visualize: false, lab: true },
  { slug: 'gradient-descent', title: 'Gradient Descent', visualize: false, lab: true },
  { slug: 'neural-networks', title: 'Neural Networks', visualize: false, lab: true },
];

export interface Item { slug: string; title: string }
export interface Summary extends Item { description: string; difficulty: string; estimated_minutes: number }
export interface Progress extends Item { subjects: string[]; completed: boolean; status: string; mastery: number; updated_at: string }
export interface Recommendation extends Item { reason: string }
export interface Subject extends Item { domain: string; category: string; concept_count: number; estimated_minutes: number }
export interface Module { id: string; title: string; topics: { id: string; title: string; concepts: Summary[] }[] }

export function useHub<T>(path: string) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<{path: string; version: number; data?: T; error?: string}>();
  useEffect(() => {
    if (!path) return;
    const request = new AbortController();
    api.get<T>(base + path, { signal: request.signal, timeout: 30000 })
      .then(({ data }) => {
        if (!request.signal.aborted) setResult({ path, version, data });
      })
      .catch(err => {
        if (request.signal.aborted) return;
        const status = err.response?.status;
        const error = status === 404 ? 'This item is unavailable.' :
          status === 401 ? 'Sign in again to continue.' :
          'Unable to load this section. Check your connection and try again.';
        setResult({ path, version, error });
      });
    return () => request.abort();
  }, [path, version]);
  const latest = result?.path === path && result.version === version ? result : undefined;
  return { data: latest?.data, error: latest?.error, retry: () => setVersion(v => v + 1) };
}

export function Pending({ error, retry }: { error?: string; retry: () => void }) {
  return <div className="kh-card kh-row" role="status">
    <Icon name={error ? 'cloud_off' : 'hourglass_top'} />
    {error || 'Loading…'}
    {error && <button className="kh-link" onClick={retry}>Retry</button>}
  </div>;
}

export function Icon({ name }: { name: string }) {
  return <span className="material-symbols-outlined" aria-hidden="true">{name}</span>;
}

export function Meter({ value, title = 'Progress' }: { value: number; title?: string }) {
  const percent = Math.min(100, Math.max(0, Math.round(value)));
  return <div className="kh-meter">
    <div className="kh-between kh-mono"><span>{title}</span>{percent}%</div>
    <div><i style={{ width: percent + '%' }} /></div>
  </div>;
}

export function Suggestions({ items }: { items?: Recommendation[] }) {
  const recs = useHub<Recommendation[]>(items ? '' : '/me/recommendations');
  const list = items ?? recs.data;
  if (!list?.length) return null;
  return <section className="kh-stack">
    <h3 className="kh-title">Recommended next</h3>
    <div className="kh-grid">
      {list.slice(0, 2).map(r => <Link key={r.slug} className="kh-card kh-between" to={lesson(r.slug)}>
        <div><strong>{r.title}</strong><p className="kh-desc">{r.reason}</p></div>
        <Icon name="arrow_forward" />
      </Link>)}
    </div>
  </section>;
}
