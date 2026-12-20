import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { projects, type StudioProject } from '../services/projectCatalog';
import { base, home, Icon, lesson, Meter, Pending, useHub, type Item } from './shared';

interface Assignment { id: string; slug: string; milestones: string[] }
interface Progress {
  id: string;
  project: string;
  completed: string[];
  submission: string | null;
  reflection: string | null;
  submitted_at: string | null;
}

function Build({ spec, project, saved }: { spec: Assignment; project: StudioProject; saved?: Progress }) {
  const [current, setCurrent] = useState(saved);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function save(path: string, data?: object, method = 'post') {
    setBusy(true);
    setError('');
    try {
      const response = await api.request<Progress>({ method, url: base + path, data });
      setCurrent(response.data);
    } catch {
      setError('Could not save. Check your connection and make sure any project link uses public HTTPS.');
    } finally {
      setBusy(false);
    }
  }
  const endpoint = '/my-projects/' + current?.id;
  return <article className="kh-card kh-stack">
    <div className="kh-between flex-wrap">
      <div>
        <span className="kh-tag">{project.level} · {project.track} · {project.hours} hours</span>
        <h3 className="kh-title">{project.title}</h3>
      </div>
      {current ? <Meter value={current.completed.length / spec.milestones.length * 100} title="Milestones" /> :
        <button className="kh-btn" disabled={busy} onClick={() => save('/projects/' + spec.id + '/start')}>Start project</button>}
    </div>
    <p className="kh-desc">{project.brief}</p>
    <div className="kh-row flex-wrap">
      <Link className="kh-link" to={lesson(spec.slug)}><Icon name="school" />Review concept</Link>
      <Link className="kh-link" to={'/projects/' + project.id}>Open Project Studio <Icon name="arrow_outward" /></Link>
    </div>
    {current && <div className="kh-stack kh-rule">
      {project.milestones.map(step => <div key={step.id}>
        <label className="kh-row cursor-pointer">
          <input type="checkbox" checked={current.completed.includes(step.id)} disabled={busy || !!current.submitted_at}
            onChange={e => save(endpoint + '/milestones/' + step.id, { completed: e.target.checked }, 'patch')} />
          <strong>{step.title}</strong>
        </label>
        <details className="kh-desc mt-2">
          <summary className="cursor-pointer">{step.outcome}</summary>
          <ul className="list-disc pl-5 my-2">{step.checks.map(check => <li key={check}>{check}</li>)}</ul>
          <p>{step.hint}</p>
        </details>
      </div>)}
      {current.submitted_at && current.submission ? <div>
        <a className="kh-link" target="_blank" rel="noopener noreferrer" href={current.submission}>
          Submitted {new Date(current.submitted_at).toLocaleDateString()} <Icon name="open_in_new" />
        </a>
        <p className="kh-desc whitespace-pre-wrap break-words">{current.reflection}</p>
      </div> : current.completed.length === spec.milestones.length && <form className="kh-stack" onSubmit={e => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        void save(endpoint + '/submit', { url: data.get('url'), reflection: data.get('reflection') });
      }}>
        <label>Repository or demo link
          <input className="kh-input w-full mt-2" name="url" required type="url" pattern="https://.*" placeholder="https://" maxLength={2000} />
        </label>
        <label>What did you test, and what would you change?
          <textarea className="kh-input w-full mt-2" name="reflection" required minLength={10} maxLength={3000} />
        </label>
        <p className="kh-desc">This private submission is final. Check your link and reflection before saving.</p>
        <button className="kh-btn" disabled={busy}>Submit project</button>
      </form>}
    </div>}
    {error && <p role="alert">{error}</p>}
  </article>;
}

export function Projects() {
  const list = useHub<Assignment[]>('/projects');
  const mine = useHub<Progress[]>('/my-projects');
  if (!list.data) return <Pending {...list} />;
  if (!mine.data) return <Pending {...mine} />;
  return <section className="kh-stack">
    <div className="kh-between flex-wrap">
      <h2 className="kh-heading">Projects</h2>
      <Link className="kh-btn secondary" to="/projects">Project Studio <Icon name="arrow_outward" /></Link>
    </div>
    <p className="kh-lead">Build from a lesson, check each milestone and save your finished work.
      Your Hub checklist is separate from the one in Project Studio.</p>
    {!list.data.length && <p className="kh-desc">No published projects yet.</p>}
    {list.data.map(spec => {
      const project = projects.find(p => p.id === spec.id);
      return project && <Build key={spec.id} spec={spec} project={project}
        saved={mine.data?.find(p => p.project === spec.id)} />;
    })}
  </section>;
}

interface Paper { id: number; title: string; source: string; url: string; concepts: Item[] }

export function Research() {
  const [query, setQuery] = useState('');
  const papers = useHub<Paper[]>('/research?limit=200');
  if (!papers.data) return <Pending {...papers} />;
  const matches = papers.data.filter(p =>
    [p.title, p.source, ...p.concepts.map(c => c.title)].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  return <section className="kh-stack">
    <div className="kh-between flex-wrap">
      <h2 className="kh-heading">Research Hub</h2>
      <Link className="kh-btn secondary" to="/research">Research workspace <Icon name="arrow_outward" /></Link>
    </div>
    <p className="kh-lead">Read the original papers behind published lessons.</p>
    <input type="search" className="kh-input" aria-label="Search papers" placeholder="Filter by paper, author or concept"
      value={query} onChange={e => setQuery(e.target.value)} />
    {!matches.length && <p role="status">No matching papers.</p>}
    <div className="kh-grid">
      {matches.map(p => <article className="kh-card kh-stack" key={p.id}>
        <span className="kh-tag">{p.source}</span>
        <h3 className="kh-title">{p.title}</h3>
        <div className="kh-row flex-wrap">
          {p.concepts.map(c => <Link className="kh-chip" key={c.slug} to={lesson(c.slug)}>{c.title}</Link>)}
        </div>
        <a href={p.url} target="_blank" rel="noopener noreferrer" className="kh-link">
          Read paper <Icon name="open_in_new" />
        </a>
      </article>)}
    </div>
    <Link to={home + '?view=projects'} className="kh-link">Try a reproduction project <Icon name="arrow_forward" /></Link>
  </section>;
}
