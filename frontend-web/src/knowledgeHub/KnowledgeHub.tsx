import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import Layout from '../components/Layout';
import { ai, cs, explore, home, Icon, lesson, Pending, subjectUrl, useHub, type Item } from './shared';
import { Dashboard, Explorer, SubjectPage } from './Catalog';
import Concept from './Concept';
import Paths from './Paths';
import Personal from './Personal';
import { Projects, Research } from './Projects';
import './hub.css';

const nav = [
  ['Overview', 'dashboard', home],
  ['Computer Science', 'computer', explore()],
  ['Artificial Intelligence', 'psychology', explore(ai)],
  ['Learning Roadmaps', 'route', home + '?view=roadmaps'],
  ['Knowledge Graph', 'hub', home + '?view=graph'],
  ['Interactive Playgrounds', 'science', home + '?view=playgrounds'],
  ['Coding Studio', 'code', home + '?view=code'],
  ['Practice & Assessments', 'quiz', home + '?view=practice'],
  ['Projects', 'folder_special', home + '?view=projects'],
  ['Research Hub', 'biotech', home + '?view=research'],
  ['My Learning', 'school', home + '?view=personal'],
  ['Course Library & GATE', 'menu_book', home + '?view=syllabus'],
];

interface Hit extends Item { type: 'concept' | 'subject'; description: string }
function Search() {
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const results = useHub<Hit[]>(query ? '/search?q=' + encodeURIComponent(query) : '');
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        input.current?.focus();
      }
      if (e.key === 'Escape') setText('');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => setQuery(text.trim()), 250);
    return () => clearTimeout(timer);
  }, [text]);
  const url = (hit: Hit) => hit.type === 'subject' ? subjectUrl(hit.slug) : lesson(hit.slug);
  return <form role="search" className="kh-search kh-row"
    onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setText(''); }}
    onSubmit={e => {
      e.preventDefault();
      if (text.trim()) navigate(text.trim() === query && results.data?.[0]
        ? url(results.data[0]) : home + '?view=syllabus&q=' + encodeURIComponent(text.trim()));
    }}>
    <Icon name="search" />
    <input type="search" aria-label="Search subjects and concepts" placeholder="Search the hub…"
      ref={input} value={text} onChange={e => setText(e.target.value)} maxLength={100} />
    <kbd>Ctrl K</kbd>
    {text.trim() && <div className="kh-card kh-results">
      <Link to={home + '?view=syllabus&q=' + encodeURIComponent(text.trim())}>
        Search course lessons, examples and formulas for “{text.trim()}”
      </Link>
      {!results.data || query !== text.trim() ? <Pending {...results} /> :
        !results.data.length ? 'No matching subjects or concepts.' :
        results.data.map(hit => <Link key={hit.type + hit.slug} to={url(hit)} className="kh-between" onClick={() => setText('')}>
          <strong>{hit.title}</strong><span className="kh-mono">{hit.type}</span>
        </Link>)}
    </div>}
  </form>;
}

export default function KnowledgeHub() {
  const [params] = useSearchParams();
  const { search } = useLocation();
  const view = params.get('view');
  const domain = params.get('domain');
  const concept = params.get('concept');
  const subject = params.get('subject');
  const [compact, setCompact] = useState(false);
  const [light, setLight] = useState(() => localStorage.getItem('hub-theme') === 'light');
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    root.current?.closest('main')?.scrollTo({ top: 0, behavior: 'instant' });
  }, [search]);
  const selected = (to: string) => to === home + search || (!!view && to === home + '?view=' + view);
  return <div className={light ? '' : 'dark'}>
    <Layout title="MyCSassistant" activePage="learning">
      <div ref={root} className={'kh ' + (light ? 'kh-light ' : '') + (compact ? 'kh-compact' : '')}>
        <aside className="kh-side">
          <div className="kh-between">
            <Link to={home} className="kh-row"><Icon name="terminal" /><strong>Knowledge Hub</strong></Link>
            <button onClick={() => setCompact(!compact)} aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'}>
              <Icon name={compact ? 'right_panel_open' : 'left_panel_close'} />
            </button>
          </div>
          <nav aria-label="Knowledge Hub">
            {nav.map(([title, icon, to]) => <Link title={title} aria-label={title} key={title} to={to} aria-current={selected(to) ? 'page' : undefined}>
              <Icon name={icon} /><span>{title}</span>
            </Link>)}
          </nav>
        </aside>
        <div className="kh-content">
          <div className="kh-toolbar kh-row">
            <Search key={search} />
            <button title="Switch Knowledge Hub theme" aria-label="Switch Knowledge Hub theme"
              onClick={() => {
                localStorage.setItem('hub-theme', light ? 'dark' : 'light');
                setLight(!light);
              }}><Icon name={light ? 'dark_mode' : 'light_mode'} /></button>
            <Link to={home + '?view=personal'} aria-label="My learning and bookmarks" title="My learning and bookmarks"><Icon name="bookmarks" /></Link>
          </div>
          <div className="kh-page">
            {concept ? <Concept key={concept} slug={concept} tab={params.get('tab') || 'overview'} /> :
              subject ? <SubjectPage key={subject} slug={subject} /> :
              domain ? <Explorer key={domain} domain={domain} /> :
              view === 'personal' ? <Personal /> :
              view === 'projects' ? <Projects /> :
              view === 'research' ? <Research /> :
              view === 'graph' || view === 'roadmaps' ? <Paths view={view} /> :
              view === 'playgrounds' || view === 'code' || view === 'practice' ? <Explorer key={view} domain={cs} mode={view} /> :
              <Dashboard />}
          </div>
        </div>
        <nav className="kh-dock" aria-label="Knowledge Hub shortcuts">
          {[[0, 'Home'], [1, 'Explore'], [4, 'Graph'], [6, 'Studio'], [10, 'Learning']].map(([index, name]) => {
            const [, icon, to] = nav[Number(index)];
            return <Link key={name} to={to} aria-current={selected(to) || (name === 'Explore' && domain) ? 'page' : undefined}>
              <Icon name={icon} />{name}
            </Link>;
          })}
        </nav>
      </div>
    </Layout>
  </div>;
}
