import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { base, home, Icon, lesson, Meter, Pending, useHub, type Item, type Progress, type Summary } from './shared';

interface Graph {
  nodes: Summary[];
  edges: { source: string; target: string; type: 'PREREQUISITE_OF' | 'RELATED_TO' }[];
}
interface Roadmap { id: string; title: string; estimated_minutes: number; concepts: Item[]; completed: number }

function GraphView({ graph, progress }: { graph: Graph; progress: Progress[] }) {
  const [focus, setFocus] = useState('transformer-architecture');
  const [filter, setFilter] = useState('');
  const [onlyDone, setOnlyDone] = useState(false);
  const states = new Map(progress.map(p => [p.slug, p]));
  const current = graph.nodes.find(n => n.slug === focus) ?? graph.nodes[0];
  if (!current) return <p>No concepts available.</p>;
  const options = graph.nodes.filter(n => (!onlyDone || states.get(n.slug)?.completed) &&
    n.title.toLowerCase().includes(filter.trim().toLowerCase()));
  const adjacent = (type: 'before' | 'after' | 'related') => graph.nodes.filter(n => graph.edges.some(e => {
    const before = e.source === n.slug && e.target === current.slug;
    const after = e.target === n.slug && e.source === current.slug;
    return type === 'related' ? e.type === 'RELATED_TO' && (before || after) :
      e.type === 'PREREQUISITE_OF' && (type === 'before' ? before : after);
  }));
  function node(n: Summary) {
    return <button key={n.slug} className="kh-card" onClick={() => setFocus(n.slug)}>
      <strong>{n.title}</strong>
      <Meter title="Mastery" value={states.get(n.slug)?.mastery ?? 0} />
    </button>;
  }
  const before = adjacent('before');
  const after = adjacent('after');
  const related = adjacent('related');
  return <>
    <div className="kh-card kh-row flex-wrap">
      <input type="search" className="kh-input grow" aria-label="Filter concepts" placeholder="Filter concepts…"
        value={filter} onChange={e => setFilter(e.target.value)} />
      <label className="kh-row"><input type="checkbox" checked={onlyDone} onChange={e => setOnlyDone(e.target.checked)} /> Completed</label>
      <select className="kh-input grow" aria-label="Focus concept" value={options.some(n => n.slug === current.slug) ? current.slug : ''}
        onChange={e => setFocus(e.target.value)}>
        <option disabled value="">{options.length ? 'Choose a concept' : 'No matches'}</option>
        {options.map(n => <option key={n.slug} value={n.slug}>{n.title}</option>)}
      </select>
    </div>
    <div className="kh-map">
      <section>
        <h3 className="kh-tag">Prerequisites</h3>
        {before.length ? before.map(node) : <p className="kh-desc">No prerequisites</p>}
      </section>
      <Icon name="arrow_forward" />
      <section className="kh-card">
        <span className="kh-tag">{current.difficulty}</span>
        <h3 className="kh-title">{current.title}</h3>
        <p className="kh-desc">{current.description}</p>
        <Meter title="Mastery" value={states.get(current.slug)?.mastery ?? 0} />
        <Link className="kh-btn" to={lesson(current.slug)}>Open concept <Icon name="arrow_forward" /></Link>
      </section>
      <Icon name="arrow_forward" />
      <section>
        <h3 className="kh-tag">Builds toward</h3>
        {after.length ? after.map(node) : <p className="kh-desc">No dependent concepts</p>}
      </section>
    </div>
    {!!related.length && <section><h3 className="kh-title mb-3">Related concepts</h3>
      <div className="kh-catalog">{related.map(node)}</div>
    </section>}
  </>;
}

function Roadmaps({ graph, progress }: { graph: Graph; progress: Progress[] }) {
  const all = useHub<Roadmap[]>('/roadmaps');
  const mine = useHub<Roadmap[]>('/my-roadmaps');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState('');
  const [steps, setSteps] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const done = new Set(progress.filter(p => p.completed).map(p => p.slug));
  async function save(id?: string) {
    setError('');
    setBusy(true);
    try {
      if (id) await api.post(base + '/roadmaps/' + encodeURIComponent(id) + '/enroll');
      else {
        await api.post(base + '/roadmaps/custom', { title: title.trim(), concepts: steps });
        setCreating(false);
        setTitle('');
        setSteps([]);
      }
      mine.retry();
    } catch {
      setError('Unable to save this roadmap. Try again.');
    } finally {
      setBusy(false);
    }
  }
  function card(p: Roadmap, enrolled: boolean) {
    const next = p.concepts.find(c => !done.has(c.slug)) ?? p.concepts[0];
    return <section className="kh-card kh-roadmap" key={p.id}>
      <div className="kh-tag">{p.estimated_minutes} min · {p.concepts.length} concepts</div>
      <h3 className="kh-title">{p.title}</h3>
      {enrolled && <Meter value={p.completed * 100 / p.concepts.length} />}
      <ol>
        {p.concepts.map((c, i) => <li key={c.slug}><Link className="kh-row" to={lesson(c.slug)}>
          {done.has(c.slug) ? <Icon name="check_circle" /> : <span className="kh-mono">{i + 1}</span>}{c.title}
        </Link></li>)}
      </ol>
      {enrolled ? <Link className="kh-btn" to={lesson(next.slug)}>Open roadmap <Icon name="arrow_forward" /></Link> :
        <button className="kh-btn secondary" disabled={busy} onClick={() => save(p.id)}>Enroll</button>}
    </section>;
  }
  if (!all.data) return <Pending {...all} />;
  if (!mine.data) return <Pending {...mine} />;
  const enrolled = new Set(mine.data.map(p => p.id));
  const browse = all.data.filter(p => !enrolled.has(p.id));
  return <>
    <div><button className="kh-btn" onClick={() => setCreating(!creating)}>
      <Icon name={creating ? 'close' : 'add'} />{creating ? 'Cancel' : 'Create roadmap'}
    </button></div>
    {creating && <form className="kh-card kh-stack" onSubmit={e => { e.preventDefault(); void save(); }}>
      <input className="kh-input" aria-label="Roadmap title" value={title} onChange={e => setTitle(e.target.value)} required maxLength={250} placeholder="Roadmap title" />
      <p>Choose concepts in study order. Prerequisites are added automatically.</p>
      <div className="kh-row flex-wrap">
        {graph.nodes.map(n => {
          const i = steps.indexOf(n.slug);
          return <button type="button" key={n.slug} className={'kh-btn' + (i < 0 ? ' secondary' : '')}
            aria-pressed={i >= 0} onClick={() => setSteps(i < 0 ? [...steps, n.slug] : steps.filter(s => s !== n.slug))}>
            {i >= 0 && (i + 1) + '. '}{n.title}
          </button>;
        })}
      </div>
      <button disabled={busy || !title.trim() || !steps.length || steps.length > 60} className="kh-btn">Save roadmap</button>
    </form>}
    {error && <p role="alert">{error}</p>}
    {!!mine.data.length && <>
      <h3 className="kh-title">My roadmaps</h3>
      <div className="kh-catalog">{mine.data.map(p => card(p, true))}</div>
    </>}
    {!!browse.length && <>
      <h3 className="kh-title">Browse roadmaps</h3>
      <div className="kh-catalog">{browse.map(p => card(p, false))}</div>
    </>}
  </>;
}

export default function Paths({ view }: { view: 'graph' | 'roadmaps' }) {
  const graph = useHub<Graph>('/graph');
  const progress = useHub<Progress[]>('/me/progress');
  return <div className="kh-stack">
    <div className="kh-switch self-start">
      <Link to={home + '?view=graph'} aria-current={view === 'graph' ? 'page' : undefined}>Knowledge Graph</Link>
      <Link to={home + '?view=roadmaps'} aria-current={view === 'roadmaps' ? 'page' : undefined}>Learning Roadmaps</Link>
    </div>
    {!graph.data ? <Pending {...graph} /> : !progress.data ? <Pending {...progress} /> :
      view === 'graph' ? <GraphView graph={graph.data} progress={progress.data} /> :
      <Roadmaps graph={graph.data} progress={progress.data} />}
  </div>;
}
