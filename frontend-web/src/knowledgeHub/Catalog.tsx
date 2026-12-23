import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ai, cs, explore, home, Icon, label, lesson, Meter, Pending, playgrounds, subjectUrl, Suggestions, useHub,
  type Item, type Module, type Progress, type Recommendation, type Subject, type Summary } from './shared';

const tools = [
  ['Playgrounds', 'Visual simulations', 'science', '?view=playgrounds'],
  ['Coding Studio', 'Browser editor', 'code', '?view=code'],
  ['Roadmaps', 'Guided paths', 'route', '?view=roadmaps'],
  ['Knowledge Graph', 'Concept links', 'hub', '?view=graph'],
  ['Practice', 'Knowledge checks', 'quiz', '?view=practice'],
  ['Projects', 'Guided builds', 'folder_special', '?view=projects'],
  ['Research', 'Find papers', 'biotech', '?view=research'],
  ['Revision', 'Spaced recall', 'history', '?view=personal'],
];

interface Domain extends Item { subject_count: number; concept_count: number }
interface Analytics { days: { date: string; events: number; seconds: number }[]; completed: number; mastered: number; streak: number }

function Illustration({ neural }: { neural: boolean }) {
  const layers = neural ? [3, 5, 7, 5, 3] : [1, 2, 4, 8];
  const points = layers.map((count, l) => Array.from({ length: count }, (_, i) => {
    const x = (i - (count - 1) / 2) * (neural ? 15 : 16) + 64;
    const y = 12 + l * (neural ? 26 : 34);
    return neural ? { x: y, y: x } : { x, y };
  }));
  return <svg className="kh-illustration" viewBox="0 0 128 128" aria-hidden="true">
    {points.map((layer, l) => layer.map(({ x, y }, i) =>
      <g key={l + '-' + i}>
        {points[l + 1]?.map((p, j) => (neural || Math.floor(j / 2) === i) &&
          <line key={j} x1={x} y1={y} x2={p.x} y2={p.y} stroke="currentColor" opacity={neural ? .35 : .8} />)}
        <circle cx={x} cy={y} r={neural ? 3 : 4} fill="currentColor" />
        <circle cx={x} cy={y} r="7" fill="currentColor" opacity=".13" />
      </g>))}
  </svg>;
}

function Activity({ days, completed, mastered, streak }: Analytics) {
  const activity = new Map(days.map(day => [day.date, day.events]));
  const today = Date.now();
  return <div className="kh-activity">
    <Link to={home + '?view=personal'} className="kh-card kh-row">
      <div className="kh-streak"><Icon name="local_fire_department" />{streak}</div>
      <div><h3 className="kh-title">Day streak</h3><p className="kh-desc">{completed} completed · {mastered} mastered</p></div>
    </Link>
    <section className="kh-card">
      <div className="kh-between"><h3 className="kh-title">Weekly Activity</h3><span className="kh-mono">12 weeks · UTC</span></div>
      <div className="kh-heat">
        {Array.from({ length: 84 }, (_, i) => {
          const date = new Date(today - (83 - i) * 86400000).toISOString().slice(0, 10);
          const count = activity.get(date) ?? 0;
          return <span key={date} title={date + ' · ' + count + ' learning events'} style={{ opacity: Math.min(.12 + count * .18, 1) }} />;
        })}
      </div>
    </section>
  </div>;
}

export function Dashboard() {
  const domains = useHub<Domain[]>('/domains');
  const subjects = useHub<Subject[]>('/subjects?limit=150');
  const history = useHub<{ progress: Progress[]; analytics: Analytics; recommendations: Recommendation[] }>('/me/dashboard');
  const last = history.data?.progress[0];
  return <div className="kh-stack">
    <div>
      <h2 className="kh-heading">Knowledge Hub</h2>
      <p className="kh-lead">Explore, understand, and master Computer Science and AI.</p>
    </div>
    {history.data ? <div className="kh-card kh-resume">
      <span className="kh-icon"><Icon name="play_circle" /></span>
      <div>
        <div className="kh-tag">{last ? 'Continue learning' : 'Start learning'}</div>
        <h3 className="kh-title">{last?.title || 'Binary Search'}</h3>
        <p className="kh-desc">{last?.status.replaceAll('_', ' ') || 'Data Structures and Algorithms'}</p>
      </div>
      <Meter title="Mastery" value={last?.mastery ?? 0} />
      <Link className="kh-btn" to={lesson(last?.slug || 'binary-search')}>{last ? 'Continue' : 'Start'} <Icon name="arrow_forward" /></Link>
    </div> : <Pending {...history} />}
    <div className="kh-grid">
      {domains.data?.map(d => {
        const isAI = d.slug === ai;
        const slugs = new Set(subjects.data?.filter(s => s.domain === d.slug).map(s => s.slug));
        const mastery = history.data?.progress.filter(p => p.subjects.some(s => slugs.has(s))).reduce((n, p) => n + p.mastery, 0);
        return <Link key={d.slug} to={explore(d.slug)} className={'kh-card kh-domain ' + (isAI ? 'kh-purple' : '')}>
          <div className="kh-between">
            <div>
              <span className="kh-chip"><Icon name={isAI ? 'psychology' : 'computer'} />{d.subject_count} subjects</span>
              <h3>{d.title}</h3>
              <p className="kh-desc">{isAI ? 'Explore neural networks, attention, transformers, and AI agents.' :
                'Study algorithms, data structures, operating systems, and networks.'}</p>
            </div>
            <Illustration neural={isAI} />
          </div>
          <div className="kh-between kh-rule">
            {subjects.data && mastery !== undefined && d.concept_count ?
              <Meter title="Mastery" value={mastery / d.concept_count} /> : <span>{d.concept_count} concepts</span>}
            <span className="kh-link">Explore <Icon name="chevron_right" /></span>
          </div>
        </Link>;
      }) ?? <Pending {...domains} />}
    </div>
    <section>
      <div className="kh-between mb-3"><h3 className="kh-title">Quick Access</h3><span className="kh-mono">8 workspaces</span></div>
      <div className="kh-tools">
        {tools.map(([name, hint, icon, path]) => <Link className="kh-card kh-row" key={name} to={path.startsWith('/') ? path : home + path}>
          <span className="kh-icon"><Icon name={icon} /></span>
          <div><strong>{name}</strong><p className="kh-desc">{hint}</p></div>
        </Link>)}
      </div>
    </section>
    {history.data && <>
      <Activity {...history.data.analytics} />
      <Suggestions items={history.data.recommendations} />
    </>}
    <Link className="kh-link" to={home + '?view=syllabus'}><Icon name="menu_book" /> Course Library &amp; GATE syllabus <Icon name="arrow_forward" /></Link>
  </div>;
}

const modes = {
  practice: 'Practice & Assessments',
  code: 'Coding Studio',
  playgrounds: 'Interactive Playgrounds',
};

export function Explorer({ domain, mode }: { domain: string; mode?: keyof typeof modes }) {
  const [filter, setFilter] = useState('');
  const [category, setCategory] = useState('');
  const [list, setList] = useState(false);
  const subjects = useHub<Subject[]>(mode ? '' : '/subjects?limit=150&domain=' + encodeURIComponent(domain));
  const graph = useHub<{ nodes: Summary[] }>(mode && mode !== 'playgrounds' ? '/graph' : '');
  const history = useHub<Progress[]>(mode ? '' : '/me/progress');
  const categories = Array.from(new Set(subjects.data?.map(s => s.category)));
  const match = (title: string) => title.toLowerCase().includes(filter.trim().toLowerCase());
  const filtered = subjects.data?.filter(s => match(s.title) && (!category || s.category === category))
    .sort((a, b) => b.concept_count - a.concept_count);
  const activities = mode === 'playgrounds'
    ? playgrounds.map(p => [p.slug, p.title, p.lab ? 'lab' : 'visualize'])
    : graph.data?.nodes.map(n => [n.slug, n.title, mode!]);
  const rows = activities?.filter(([, title]) => match(title));
  return <div className="kh-stack">
    <div className="kh-between flex-wrap">
      <h2 className="kh-heading">{mode ? modes[mode] : 'Subject Explorer'}</h2>
      {!mode && <div className="kh-switch">{[cs, ai].map(d => <Link key={d} to={explore(d)} aria-current={domain === d ? 'page' : undefined}>{label(d)}</Link>)}</div>}
    </div>
    <div className="kh-card kh-row flex-wrap">
      <input className="kh-input flex-1" type="search" placeholder={mode ? 'Filter concepts…' : 'Filter subjects…'}
        aria-label={mode ? 'Filter concepts' : 'Filter subjects'} value={filter} onChange={e => setFilter(e.target.value)} />
      {!mode && <select className="kh-input" aria-label="Category" value={category} onChange={e => setCategory(e.target.value)}>
        <option value="">All categories</option>
        {categories.map(c => <option key={c}>{c}</option>)}
      </select>}
      <button className="kh-btn secondary kh-layout-toggle" onClick={() => setList(!list)} aria-label={list ? 'Grid view' : 'List view'}>
        <Icon name={list ? 'grid_view' : 'view_list'} />
      </button>
    </div>
    <div className={list ? 'kh-stack' : 'kh-catalog'}>
      {mode ? rows?.map(([slug, title, tab]) =>
        <Link key={slug} className="kh-card kh-between" to={lesson(slug, tab)}>
          <div><span className="kh-tag">{tab}</span><h3 className="kh-title">{title}</h3></div>
          <Icon name="arrow_forward" />
        </Link>) ?? <Pending {...graph} /> :
        filtered?.map(s => {
          const count = history.data?.filter(p => p.completed && p.subjects.includes(s.slug)).length;
          return <Link key={s.slug} className="kh-card kh-subject" to={subjectUrl(s.slug)}>
            <div className="kh-between"><span className="kh-icon"><Icon name={s.domain === ai ? 'psychology' : 'account_tree'} /></span>
              <span className="kh-chip">{s.category}</span>
            </div>
            <h3 className="kh-title">{s.title}</h3>
            {s.concept_count ? <>
              <p className="kh-mono">{s.concept_count} concept{s.concept_count !== 1 && 's'} · {s.estimated_minutes} min</p>
              {count !== undefined && <Meter value={100 * count / s.concept_count} />}
              <span className="kh-btn">Explore subject <Icon name="arrow_forward" /></span>
            </> : <p className="kh-desc">No published concepts yet</p>}
          </Link>;
        }) ?? <Pending {...subjects} />}
    </div>
    {(mode ? rows : filtered)?.length === 0 && <p className="kh-desc">No matches. Try a different filter.</p>}
  </div>;
}

export function SubjectPage({ slug }: { slug: string }) {
  const path = '/subjects/' + encodeURIComponent(slug);
  const subject = useHub<Subject>(path);
  const curriculum = useHub<Module[]>(path + '/curriculum');
  const history = useHub<Progress[]>('/me/progress');
  if (!subject.data) return <Pending {...subject} />;
  if (!curriculum.data) return <Pending {...curriculum} />;
  const s = subject.data;
  const concepts = curriculum.data.flatMap(m => m.topics.flatMap(t => t.concepts));
  const finished = new Set(history.data?.filter(p => p.completed).map(p => p.slug));
  const next = concepts.find(c => !finished.has(c.slug));
  const count = concepts.filter(c => finished.has(c.slug)).length;
  return <div className="kh-stack">
    <div className="kh-row flex-wrap">
      <Link className="kh-link" to={home}>Knowledge Hub</Link><Icon name="chevron_right" />
      <Link className="kh-link" to={explore(s.domain)}>{label(s.domain)}</Link>
    </div>
    <section className="kh-card kh-between flex-wrap">
      <div className="flex-1"><span className="kh-chip">{s.category}</span>
        <h2 className="kh-heading my-3">{s.title}</h2>
        <div className="kh-mono">{concepts.length} concepts · {s.estimated_minutes} min estimated</div>
      </div>
      {!!concepts.length && <div className="kh-stack grow max-w-xs">
        {history.data && <Meter title="Overall progress" value={count * 100 / concepts.length} />}
        <Link className="kh-btn" to={lesson((next ?? concepts[0]).slug)}>
          <Icon name="play_arrow" />{next ? count ? 'Continue' : 'Start learning' : 'Review'}
        </Link>
      </div>}
    </section>
    <div className="kh-tabs">
      <span aria-current="page">Curriculum</span>
      <Link to={home + '?view=roadmaps'}>Roadmaps</Link>
      <Link to={home + '?view=graph'}>Knowledge Graph</Link>
    </div>
    {!concepts.length && <p>No concepts have been published for this subject yet. <Link className="kh-link" to={explore(s.domain)}>Explore other subjects</Link></p>}
    {curriculum.data.map(m => <details className="kh-card kh-module" key={m.id} open>
      <summary>{m.title}</summary>
      {m.topics.map(t => <section key={t.id}>
        <h4 className="kh-tag">{t.title}</h4>
        {t.concepts.map(c => <Link key={c.slug} className="kh-row" to={lesson(c.slug)}>
          <Icon name={finished.has(c.slug) ? 'check_circle' : 'play_circle'} />
          <div className="flex-1"><strong>{c.title}</strong><p className="kh-desc">{c.description}</p></div>
          <span className="kh-chip hidden sm:inline-flex">{c.difficulty}</span>
          <span className="kh-mono">{c.estimated_minutes}m</span>
        </Link>)}
      </section>)}
    </details>)}
  </div>;
}
