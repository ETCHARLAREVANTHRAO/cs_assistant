import { projectStorageKey, readProgress, completeCount, type Progress, type MilestoneProgress } from '../services/projectProgress';
import { useState, type FormEvent } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import Layout from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { projects, type Milestone, type StudioProject } from '../services/projectCatalog';
import { analyzeRepository, askRepository, repositoryError, type RepositoryAnswer } from '../services/githubAnalyzer';

const panel = 'rounded-2xl border border-border bg-surface p-5 sm:p-6';
const input = 'w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-text-primary focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20';
const primary = 'inline-flex items-center justify-center rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50';
const outline = 'inline-flex items-center justify-center rounded-lg border border-border px-3 py-2 text-sm font-semibold text-text-primary hover:border-primary hover:text-primary';
const muted = 'text-sm leading-relaxed text-text-muted';
const tracks = [...new Set(projects.map((project) => project.track))].sort();
const levels = ['Beginner', 'Intermediate', 'Advanced'];

function ProgressBar({ project, progress }: { project: StudioProject; progress: Progress }) {
  const complete = completeCount(project, progress);
  return (
    <div className="space-y-1">
      <p className="text-xs font-medium text-text-muted">{complete} of {project.milestones.length} milestones complete</p>
      <progress className="h-2 w-full accent-primary" value={complete} max={project.milestones.length} aria-label={`${project.title} progress`} />
    </div>
  );
}

function ProjectCatalog({ progress }: { progress: Progress }) {
  const [query, setQuery] = useState('');
  const [track, setTrack] = useState('');
  const [level, setLevel] = useState('');
  const [hours, setHours] = useState('');
  const [started, setStarted] = useState(false);
  const filtered = projects.filter((project) => (
    (!track || project.track === track)
    && (!level || project.level === level)
    && (!hours || project.hours <= Number(hours))
    && (!started || Boolean(progress[project.id]))
    && [project.title, project.brief, project.track, ...project.skills].join(' ').toLowerCase().includes(query.trim().toLowerCase())
  ));
  return (
    <div className="space-y-4">
      <div className={panel}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input type="search" className={input} aria-label="Search projects" placeholder="Search projects or skills" value={query} onChange={(event) => setQuery(event.target.value)} />
          <select className={input} aria-label="Track" value={track} onChange={(event) => setTrack(event.target.value)}>
            <option value="">All tracks</option>
            {tracks.map((value) => <option key={value}>{value}</option>)}
          </select>
          <select className={input} aria-label="Difficulty" value={level} onChange={(event) => setLevel(event.target.value)}>
            <option value="">All levels</option>
            {levels.map((value) => <option key={value}>{value}</option>)}
          </select>
          <select className={input} aria-label="Time available" value={hours} onChange={(event) => setHours(event.target.value)}>
            <option value="">Any duration</option>
            <option value="12">Up to 12 hours</option>
            <option value="16">Up to 16 hours</option>
            <option value="20">Up to 20 hours</option>
          </select>
        </div>
        <label className="mt-3 flex items-center gap-2 text-sm text-text-primary">
          <input type="checkbox" checked={started} onChange={(event) => setStarted(event.target.checked)} className="accent-primary" />
          My projects
        </label>
      </div>
      <p className={muted} role="status">{filtered.length} {filtered.length === 1 ? 'project' : 'projects'}</p>
      {filtered.length === 0 && <p className={panel}>Try changing your search or filters.</p>}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((project) => (
          <article className={`${panel} flex flex-col gap-3`} key={project.id}>
            <p className="text-xs font-semibold text-primary">{project.track} · {project.level} · {project.hours} hr</p>
            <h2 className="text-lg font-semibold text-text-primary">{project.title}</h2>
            <p className={muted}>{project.brief}</p>
            <ul className="mb-2 flex flex-wrap gap-1.5">
              {project.skills.map((skill) => <li key={skill} className="rounded-full border border-border px-2 py-1 text-xs text-text-muted">{skill}</li>)}
            </ul>
            <div className="mt-auto space-y-3">
              <ProgressBar project={project} progress={progress} />
              <Link to={`/projects/${project.id}`} className={outline}>{progress[project.id] ? 'Continue project' : 'View project'}</Link>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

function RepoCoach({ project, milestone, initialRepo, initialRef }: {
  project?: StudioProject;
  milestone?: Milestone;
  initialRepo: string;
  initialRef: string;
}) {
  const [repository, setRepository] = useState(initialRepo);
  const [ref, setRef] = useState(initialRef);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<(RepositoryAnswer & { name: string; commit: string }) | null>(null);
  const [requestType, setRequestType] = useState<'review' | 'interview'>('review');

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || !repository.trim()) return;
    const action = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'interview' ? 'interview' : 'review';
    setBusy(true);
    setError('');
    setResult(null);
    setRequestType(action);
    try {
      const report = await analyzeRepository(repository.trim(), ref.trim());
      let question = 'Design a smaller project that teaches the concepts used in this repository. Give the target learner, prerequisites, an achievable scope and time estimate, three milestones with concrete acceptance checks and hints, and one stretch goal. Explain the connection to the original repository and cite the relevant file excerpts.';
      if (action === 'interview') {
        const focus = milestone && project ? `my "${project.title}" implementation, focusing on "${milestone.title}"` : 'my implementation in this repository';
        question = `Interview me about ${focus}. Give three questions tied to actual files that test my design reasoning. Keep answers under a separate optional study section.`;
      } else if (project && milestone) {
        question = `Review my "${project.title}" implementation for the milestone "${milestone.title}". It should achieve: ${milestone.outcome} Acceptance checks: ${milestone.checks.join(' | ')}. For each check say what is supported by the snippets and what remains unverified. Suggest a focused test and one practical next change. This is a static review.`;
      }
      const answer = await askRepository(report, question, null);
      setResult({ ...answer, name: report.name, commit: report.commit });
    } catch (failure) {
      setError(repositoryError(failure, 'Could not prepare repo feedback. Try again.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={panel}>
      <h2 className="text-lg font-semibold text-text-primary">{milestone ? 'Review your milestone' : 'Generate a project from a repo'}</h2>
      <p className={`${muted} mt-1`}>{milestone
        ? `Submit public code for “${milestone.title}” to get feedback against its checks, or practice explaining it in an interview.`
        : 'Use a public repository as inspiration for a smaller project with its own milestones and acceptance checks.'}</p>
      <form className="mt-4 grid gap-3" onSubmit={submit}>
        <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <label className="space-y-1 text-sm text-text-primary">
            <span>Public GitHub repository</span>
            <input className={input} value={repository} onChange={(event) => setRepository(event.target.value)} placeholder="owner/repo" required maxLength={280} disabled={busy} />
          </label>
          <label className="space-y-1 text-sm text-text-primary">
            <span>Branch, tag, or commit (optional)</span>
            <input className={input} value={ref} onChange={(event) => setRef(event.target.value)} placeholder="Default branch" maxLength={200} disabled={busy} />
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="submit" value="review" className={primary} disabled={busy || !repository.trim()}>{milestone ? 'Review code' : 'Generate project'}</button>
          <button type="submit" value="interview" className={outline} disabled={busy || !repository.trim()}>Generate interview questions</button>
        </div>
      </form>
      {busy && <p className={`${muted} mt-3`} role="status">Reading the repository and preparing {requestType === 'interview' ? 'your questions' : 'feedback'}…</p>}
      {error && <p className="mt-3 rounded-lg bg-red-500/10 p-3 text-sm text-text-primary" role="alert">{error}</p>}
      {result && (
        <div className="mt-4 space-y-4 rounded-lg border border-border bg-background p-4">
          <p className={muted}>{result.name} · <code>{result.commit.slice(0, 7)}</code></p>
          <div className="space-y-3 break-words text-sm leading-relaxed text-text-primary [&_h2]:font-semibold [&_h3]:font-semibold [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5 [&_pre]:overflow-auto">
            <ReactMarkdown remarkPlugins={[remarkGfm]} disallowedElements={['a', 'img']} unwrapDisallowed>{result.answer}</ReactMarkdown>
          </div>
          <details open>
            <summary className="cursor-pointer text-sm font-semibold text-text-primary">Source files</summary>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
              {result.sources.map((file) => <li key={file.path}><a href={file.url} target="_blank" rel="noreferrer" className="break-all text-primary hover:underline">{file.path}</a></li>)}
            </ol>
          </details>
          <button type="button" className={outline} onClick={() => {
            const citations = result.sources.map((source, index) => `- [${index + 1}] ${source.path} — ${source.url}`);
            const content = [`# ${result.name}`, `Commit: ${result.commit}`, result.answer, '## Source files', ...citations].join('\n\n');
            const url = URL.createObjectURL(new Blob([content], { type: 'text/markdown;charset=utf-8' }));
            const anchor = document.createElement('a');
            anchor.href = url;
            anchor.download = `${result.name.replace('/', '-')}-${requestType}-${result.commit.slice(0, 7)}.md`;
            anchor.click();
            window.setTimeout(() => URL.revokeObjectURL(url), 1000);
          }}>Download Markdown</button>
        </div>
      )}
    </section>
  );
}

function ProjectDetails({ project, progress, save }: {
  project: StudioProject;
  progress: Progress;
  save: (projectId: string, milestone: string, data: MilestoneProgress) => void;
}) {
  const [selected, setSelected] = useState(() => project.milestones.find((milestone) =>
    progress[project.id]?.[milestone.id]?.checks.length !== milestone.checks.length,
  )?.id ?? project.milestones[0].id);
  const milestone = project.milestones.find((item) => item.id === selected) ?? project.milestones[0];
  const state = progress[project.id]?.[milestone.id] ?? { checks: [], notes: '' };
  return (
    <>
      <section className={panel}>
        <Link to="/projects" className="text-sm font-medium text-primary hover:underline">← All projects</Link>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-text-primary">{project.title}</h1>
        <p className={`${muted} mt-1`}>{project.track} · {project.level} · {project.hours} hours</p>
        <p className="my-3 text-sm text-text-primary">{project.brief}</p>
        <p className={muted}><strong>Prerequisites</strong> {project.prerequisites}</p>
        <p className={`${muted} mb-4`}><strong>Stretch goal</strong> {project.stretch}</p>
        <ProgressBar project={project} progress={progress} />
      </section>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <nav aria-label="Project milestones" className={`${panel} h-fit space-y-2`}>
          <h2 className="text-lg font-semibold text-text-primary">Milestones</h2>
          {project.milestones.map((item) => {
            const complete = progress[project.id]?.[item.id]?.checks.length === item.checks.length;
            return (
              <button type="button" key={item.id} aria-pressed={item.id === milestone.id} className={`${item.id === milestone.id ? primary : outline} w-full justify-start text-left`} onClick={() => setSelected(item.id)}>
                {item.title}{complete && <span aria-label="completed" className="ml-2">✓</span>}
              </button>
            );
          })}
          <p className={muted}>Progress and notes are saved in this browser for your account.</p>
        </nav>
        <section className={panel} key={milestone.id}>
          <h2 className="text-lg font-semibold text-text-primary">{milestone.title}</h2>
          <p className={`${muted} mt-1`}>{milestone.outcome}</p>
          <fieldset className="my-4 space-y-2">
            <legend className="mb-2 text-sm font-semibold text-text-primary">Acceptance checks</legend>
            {milestone.checks.map((check, index) => (
              <label key={check} className="flex items-start gap-2 rounded-lg border border-border p-3 text-sm text-text-primary">
                <input className="mt-0.5 accent-primary" type="checkbox" checked={state.checks.includes(index)} onChange={(event) => {
                  const checks = event.target.checked ? [...state.checks, index] : state.checks.filter((value) => value !== index);
                  save(project.id, milestone.id, { ...state, checks });
                }} />
                {check}
              </label>
            ))}
          </fieldset>
          <details className="mb-4 text-sm">
            <summary className="cursor-pointer font-semibold text-primary">Show a hint</summary>
            <p className={`${muted} mt-1`}>{milestone.hint}</p>
          </details>
          <label className="block space-y-1 text-sm text-text-primary">
            <span>Your notes</span>
            <textarea className={input} rows={3} maxLength={2000} value={state.notes} onChange={(event) => save(project.id, milestone.id, { ...state, notes: event.target.value })} placeholder="Record what you tried and how you checked it." />
          </label>
        </section>
      </div>
      <RepoCoach key={milestone.id} project={project} milestone={milestone} initialRepo="" initialRef="" />
    </>
  );
}

function StudioContent({ storageKey }: { storageKey: string }) {
  const { projectId } = useParams();
  const [search] = useSearchParams();
  const [progress, setProgress] = useState(() => readProgress(storageKey));
  const [storageError, setStorageError] = useState(false);
  const project = projects.find((item) => item.id === projectId);

  function save(projectId: string, milestone: string, data: MilestoneProgress) {
    const next = { ...progress, [projectId]: { ...progress[projectId], [milestone]: data } };
    setProgress(next);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-4 py-6 sm:px-8 sm:py-10">
      {storageError && <p role="alert" className={panel}>Your browser could not save this progress. It is available until you leave the page.</p>}
      {project
        ? <ProjectDetails key={project.id} project={project} progress={progress} save={save} />
        : (
          <>
            <section className={panel}>
              <h1 className="text-2xl font-bold tracking-tight text-text-primary sm:text-3xl">Project Studio</h1>
              <p className={`${muted} mt-1`}>Choose a software project, check what you’ve built at each milestone, and get feedback on your code.</p>
              {projectId && <p className={`${muted} mt-2`} role="status">That project isn’t in the catalog. Choose a project below.</p>}
            </section>
            {search.has('repo') && <RepoCoach key={search.toString()} initialRepo={search.get('repo') ?? ''} initialRef={search.get('ref') ?? ''} />}
            <ProjectCatalog progress={progress} />
            {!search.has('repo') && <RepoCoach initialRepo="" initialRef="" />}
          </>
        )}
    </div>
  );
}

export default function ProjectStudio() {
  const { currentUser } = useAuth();
  const storageKey = projectStorageKey(currentUser?.uid);
  return <Layout activePage="projects" title="Project Studio"><StudioContent key={storageKey} storageKey={storageKey} /></Layout>;
}
