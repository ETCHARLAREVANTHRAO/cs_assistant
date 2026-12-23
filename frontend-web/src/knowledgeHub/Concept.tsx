import { lazy, Suspense, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { api } from '../services/api';
import Activities from './Activities';
import { base, home, Icon, label, lesson, Pending, playgrounds, subjectUrl, Suggestions, useHub,
  type Module, type Progress, type Summary } from './shared';

interface ConceptDetails extends Summary {
  subjects: string[];
  prerequisites: Summary[];
  related: Summary[];
  learning_objectives: string[];
}
interface Block { type: string; data: { text: string; rows?: string[][]; format?: string } }
interface Diagram { title: string; nodes: string[]; edges: [number, number][] }
interface Reference { title: string; type: string; source: string; url: string; description?: string }

const Formula = lazy(() => import('./Formula'));
const events = base + '/me/learning-events';
const tabs = {
  overview: 'Overview', visualize: 'Visualize', lab: 'Interactive Lab', videos: 'Videos',
  notes: 'Notes', resources: 'Blogs & Docs', code: 'Code', practice: 'Practice',
  applications: 'Applications', tutor: 'AI Tutor',
};

function useLearning(slug: string) {
  const [opened] = useState(() => crypto.randomUUID());
  const [done, setDone] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    const refresh = () => {
      api.get<Progress[]>(base + '/me/progress').then(({ data }) => {
        if (!active) return;
        setDone(data.some(p => p.slug === slug && p.completed));
        setRevision(r => r + 1);
      }).catch(() => { if (active) setError('Could not refresh progress.'); });
    };
    api.post<Progress>(events, { slug, event: 'opened', event_id: opened })
      .then(({ data }) => { if (active && data.completed) setDone(true); })
      .catch(() => { if (active) setError('Could not save this visit.'); });
    const now = () => performance.now();
    let lastAction = now();
    const touch = () => { lastAction = now(); };
    const pause = () => { lastAction = -Infinity; };
    const timer = setInterval(() => {
      if (document.visibilityState !== 'visible' || !document.hasFocus() || now() - lastAction > 60000) return;
      api.post(events, { slug, event: 'studied', event_id: crypto.randomUUID(), seconds: 30 })
        .catch(() => { if (active) setError('Could not save study time.'); });
    }, 30000);
    const interactions = ['keydown', 'pointerdown', 'wheel', 'focus', 'touchstart'];
    interactions.forEach(name => window.addEventListener(name, touch, { passive: true }));
    window.addEventListener('blur', pause);
    window.addEventListener('hub-progress', refresh);
    return () => {
      active = false;
      clearInterval(timer);
      interactions.forEach(name => window.removeEventListener(name, touch));
      window.removeEventListener('blur', pause);
      window.removeEventListener('hub-progress', refresh);
    };
  }, [slug, opened]);
  async function complete() {
    setSaving(true);
    setError('');
    try {
      await api.post(events, { slug, event: 'completed', event_id: 'complete-' + opened });
      setDone(true);
      setRevision(r => r + 1);
    } catch {
      setError('Could not save completion. Try again.');
    } finally {
      setSaving(false);
    }
  }
  return { complete, done, saving, error, revision };
}

function Content({ path }: { path: string }) {
  const blocks = useHub<Block[]>(path);
  if (!blocks.data) return <Pending {...blocks} />;
  return <div className="kh-text">
    {blocks.data.map(({ type, data }, i) => {
      if (data.rows) return <div key={i} className="overflow-auto"><table>
        <caption>{data.text}</caption>
        <tbody>{data.rows.map((row, j) => <tr key={j}>{row.map((cell, k) => <td key={k}>{cell}</td>)}</tr>)}</tbody>
      </table></div>;
      if (type === 'heading') return <h3 className="kh-title" key={i}>{data.text}</h3>;
      if (data.format === 'latex' || type === 'formula') return <Suspense key={i} fallback={<code>{data.text}</code>}>
        <Formula source={data.text} />
      </Suspense>;
      if (data.format === 'markdown') return <ReactMarkdown key={i} remarkPlugins={[remarkGfm]} skipHtml
        disallowedElements={['img']} components={{ a: ({ children, href }) =>
          href?.startsWith('https://') ? <a href={href} className="kh-link" target="_blank" rel="noreferrer">{children}</a> : <span>{children}</span>
        }}>{data.text}</ReactMarkdown>;
      if (type === 'code' || data.format === 'mermaid') return <pre key={i}>{data.text}</pre>;
      if (type === 'bullet_list' || type === 'numbered_list') {
        const List = type === 'bullet_list' ? 'ul' : 'ol';
        return <List key={i}>{data.text.split('\n').map((line, j) => <li key={j}>{line}</li>)}</List>;
      }
      return <div key={i}>
        {type !== 'paragraph' && <strong className="kh-tag">{type.replaceAll('_', ' ')}</strong>}
        <p>{data.text}</p>
      </div>;
    })}
  </div>;
}

function Diagrams({ path }: { path: string }) {
  const diagrams = useHub<Diagram[]>(path + '/diagrams');
  if (!diagrams.data) return <Pending {...diagrams} />;
  return <>{diagrams.data.map((d, i) => {
    // Use text nodes only. A cyclic or branching graph is represented by its adjacency list.
    const outgoing = d.nodes.map(() => [] as number[]);
    const incoming = new Set<number>();
    for (const [a, b] of d.edges) {
      outgoing[a].push(b);
      incoming.add(b);
    }
    const chain = d.edges.length === d.nodes.length - 1 && d.edges.every(([a, b]) => b === a + 1 && outgoing[a].length === 1);
    return <figure className="kh-card" key={i}>
      <figcaption className="kh-title mb-4">{d.title}</figcaption>
      {chain ? <ol className="kh-flow">
        {d.nodes.map((node, j) => <li key={j}>
          {j > 0 && <Icon name="arrow_forward" />}<span>{node}</span>
        </li>)}
      </ol> : <ul className="kh-fan">
        {d.nodes.map((node, j) => (outgoing[j].length > 0 || !incoming.has(j)) && <li key={j}>
          <span>{node}</span>
          {!!outgoing[j].length && <>
            <span className="sr-only">connects to</span><Icon name="arrow_forward" />
            <ul>{outgoing[j].map((n, k) => <li key={k}>{d.nodes[n]}</li>)}</ul>
          </>}
        </li>)}
      </ul>}
    </figure>;
  })}</>;
}

function Reading({ path, video }: { path: string; video: boolean }) {
  const refs = useHub<Reference[]>(path + (video ? '/videos' : '/resources'));
  if (!refs.data) return <Pending {...refs} />;
  const links = refs.data.filter(r => r.url.startsWith('https://') && (video || !['video', 'playlist'].includes(r.type)));
  return links.length ? <div className="kh-grid">
    {links.map(r => <a key={r.url} href={r.url} target="_blank" rel="noreferrer" className="kh-card kh-between">
      <div>
        <div className="kh-tag">{r.type.replaceAll('_', ' ')}</div>
        <strong>{r.title}</strong>
        <p className="kh-desc">{r.source}</p>
        {r.description && <p className="kh-desc">{r.description}</p>}
      </div>
      <Icon name={video ? 'play_circle' : 'open_in_new'} />
    </a>)}
  </div> : <p className="kh-desc">No {video ? 'videos' : 'reading links'} have been published for this concept yet.</p>;
}

function Applications({ path }: { path: string }) {
  const items = useHub<string[]>(path + '/applications');
  if (!items.data) return <Pending {...items} />;
  return <section className="kh-card kh-text">
    <h3 className="kh-title">Where this applies</h3>
    {items.data.length ? <ul>{items.data.map((a, i) => <li key={i}>{a}</li>)}</ul> : 'No examples published yet.'}
  </section>;
}

function LessonBody({ concept, tab }: { concept: ConceptDetails; tab: keyof typeof tabs }) {
  const { slug, title } = concept;
  const path = '/concepts/' + encodeURIComponent(slug);
  if (tab === 'overview') return <>
    <div className="kh-overview">
      <section className="kh-card">
        <h3 className="kh-title kh-row mb-4"><Icon name="lightbulb" /> How it works</h3>
        <Content path={path + '/overview'} />
      </section>
      <section className="kh-card kh-text">
        <h3 className="kh-title">Learning goals</h3>
        <ul>{concept.learning_objectives.map(item => <li key={item}>{item}</li>)}</ul>
        {concept.prerequisites.length > 0 && <>
          <h4 className="kh-tag">Prerequisites</h4>
          {concept.prerequisites.map(p => <Link className="kh-link" key={p.slug} to={lesson(p.slug)}>{p.title}</Link>)}
        </>}
        <Link className="kh-btn secondary" to={lesson(slug, 'tutor')}><Icon name="psychology" /> Ask AI Tutor</Link>
      </section>
    </div>
    <Diagrams path={path} />
  </>;
  if (tab === 'notes') return <>
    <section className="kh-card"><Content path={path + '/notes'} /></section>
    <Activities slug={slug} title={title} mode="notes" />
  </>;
  if (tab === 'resources' || tab === 'videos') return <Reading path={path} video={tab === 'videos'} />;
  if (tab === 'applications') return <Applications path={path} />;
  return <Activities slug={slug} title={title} mode={tab} />;
}

function Workspace({ concept, tab }: { concept: ConceptDetails; tab: string }) {
  const { slug, subjects, title } = concept;
  const subject = subjects[0];
  const curriculum = useHub<Module[]>(subject ? '/subjects/' + encodeURIComponent(subject) + '/curriculum' : '');
  const trail = curriculum.data?.flatMap(m => m.topics).find(t => t.concepts.some(c => c.slug === slug));
  const state = useLearning(slug);
  const visible = (Object.keys(tabs) as (keyof typeof tabs)[]).filter(key => {
    if (key === 'visualize' || key === 'lab') return playgrounds.some(p => p.slug === slug && p[key]);
    return true;
  });
  const current = visible.find(t => t === tab) || 'overview';
  const next = visible[visible.indexOf(current) + 1];
  return <div className="kh-stack">
    <div className="kh-between flex-wrap">
      <div className="kh-row flex-wrap">
        <Link className="kh-link" to={home}>Knowledge Hub</Link>
        {subject && <><Icon name="chevron_right" /><Link className="kh-link" to={subjectUrl(subject)}>{label(subject)}</Link></>}
        {trail && <><Icon name="chevron_right" />{trail.title}</>}
      </div>
      <div className="kh-row flex-wrap">
        <Activities mode="bookmark" slug={slug} title={title} />
        <button className="kh-btn" disabled={state.done || state.saving} onClick={state.complete}>
          <Icon name="check_circle" />{state.done ? 'Completed' : state.saving ? 'Saving…' : 'Mark as complete'}
        </button>
      </div>
    </div>
    {state.error && <p role="alert">{state.error}</p>}
    <div>
      <div className="kh-row flex-wrap">
        <h2 className="kh-heading">{title}</h2>
        <span className="kh-chip">{concept.difficulty} · {concept.estimated_minutes} min</span>
      </div>
      <p className="kh-lead">{concept.description}</p>
    </div>
    <nav className="kh-tabs" aria-label="Concept sections">
      {visible.map(key => <Link key={key} to={lesson(slug, key)} aria-current={current === key ? 'page' : undefined}>{tabs[key]}</Link>)}
    </nav>
    <LessonBody key={current} concept={concept} tab={current} />
    <div className="kh-between flex-wrap">
      <div className="kh-row flex-wrap">
        {concept.related.length > 0 && <strong>Related concepts</strong>}
        {concept.related.map(c => <Link key={c.slug} className="kh-chip" to={lesson(c.slug)}>{c.title}</Link>)}
      </div>
      {next && <Link className="kh-link" to={lesson(slug, next)}>{tabs[next]} <Icon name="arrow_forward" /></Link>}
    </div>
    {state.done && current !== 'practice' && <Suggestions key={state.revision} />}
  </div>;
}

export default function Concept({ slug, tab }: { slug: string; tab: string }) {
  const concept = useHub<ConceptDetails>('/concepts/' + encodeURIComponent(slug));
  return concept.data ? <Workspace concept={concept.data} tab={tab} /> : <Pending {...concept} />;
}
