import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Link, useSearchParams } from 'react-router-dom';
import Layout from '../components/Layout';
import {
  analyzeRepository, askRepository, repositoryError,
  type RepoFile, type RepositoryAnswer, type RepositoryReport,
} from '../services/githubAnalyzer';

const panel = 'rounded-2xl border border-border bg-surface p-5 sm:p-6';
const field = 'w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20';
const primary = 'inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50';
const secondary = 'inline-flex items-center justify-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium text-text-primary hover:border-primary hover:text-primary disabled:opacity-50';
const muted = 'text-sm leading-relaxed text-text-muted';
const readingHints: Record<string, string> = {
  Readme: 'Purpose and setup',
  Manifest: 'Dependencies and commands',
  'Entry point': 'Where the program starts',
  'Build & deploy': 'How it builds and ships',
  Test: 'Expected behavior',
  Documentation: 'Design and contribution details',
};
const tabNames = ['Overview', 'Files', 'AI guide'] as const;
const prompts = [
  { label: 'Architecture tour', question: 'Give me an architecture tour. Trace one real flow from an entry point through the main components and explain the concepts involved.' },
  { label: 'Stack walkthrough', question: 'Explain the technology stack and distinguish runtime dependencies, development tools, and build or deployment tooling. Cite the manifests and give a short practice task.' },
  { label: 'Run and test', question: 'Summarize the documented prerequisites, setup, run and test steps. Separate documented commands from anything you have to infer.' },
  { label: 'Portfolio review', question: 'Review this repository as a portfolio project. Identify strengths and give three actionable improvements for setup, structure, tests or documentation. End with two interview questions about design decisions.' },
  { label: 'First contribution', question: 'Suggest a small first contribution based on the files shown. Explain the relevant code, the change, and how a contributor could check their work.' },
];

type Tab = typeof tabNames[number];
type GuideEntry = RepositoryAnswer & { question: string };

function Icon({ name }: { name: string }) {
  return <span aria-hidden="true" className="material-symbols-outlined text-[18px] leading-none">{name}</span>;
}

function GitHubLink({ url, children }: { url: string; children: ReactNode }) {
  return <a href={url} target="_blank" rel="noreferrer" className="break-all font-medium text-primary hover:underline">{children}</a>;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={panel}>
      <h2 className="mb-4 text-lg font-semibold text-text-primary">{title}</h2>
      {children}
    </section>
  );
}

function FileList({ files, onFocus, showHints = false }: {
  files: RepoFile[];
  onFocus: (path: string) => void;
  showHints?: boolean;
}) {
  return (
    <ul className="divide-y divide-border">
      {files.map((file) => (
        <li key={file.path} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
          <div className="min-w-0">
            <GitHubLink url={file.url}><code>{file.path}</code></GitHubLink>
            <span className="ml-2 text-xs text-text-muted">{file.role}</span>
            {showHints && readingHints[file.role] && <p className="mt-0.5 text-xs text-text-muted">{readingHints[file.role]}</p>}
          </div>
          {file.can_focus && (
            <button type="button" onClick={() => onFocus(file.path)} className={secondary} aria-label={`Ask AI about ${file.path}`}>
              Ask AI
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

function Overview({ report, onFocus, onBrowse, onPlanIssue }: {
  report: RepositoryReport;
  onFocus: (path: string) => void;
  onBrowse: (directory: string) => void;
  onPlanIssue: (issue: RepositoryReport['issues'][number]) => void;
}) {
  const languages = Object.entries(report.languages).sort((a, b) => b[1] - a[1]);
  const totalBytes = languages.reduce((count, [, bytes]) => count + bytes, 0);
  const folders = new Map<string, number>();
  for (const file of report.files) {
    const firstSlash = file.path.indexOf('/');
    const folder = firstSlash === -1 ? '.' : file.path.slice(0, firstSlash);
    folders.set(folder, (folders.get(folder) ?? 0) + 1);
  }
  const topFolders = [...folders].sort((a, b) => b[1] - a[1]).slice(0, 8);
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <div className="space-y-4">
        <Section title="Reading order">
          <p className={muted}>Start with documentation, then follow the manifests, entry points, and tests detected from the file tree.</p>
          {report.reading_order.length > 0 ? <FileList files={report.reading_order} onFocus={onFocus} showHints />
            : <p className={`${muted} mt-3`}>Explore the Files tab to choose a starting point.</p>}
        </Section>
        {report.readme && (
          <Section title="README">
            <GitHubLink url={report.readme.url}>{report.readme.path} ↗</GitHubLink>
            {report.readme_excerpt && (
              <details className="mt-3 text-sm">
                <summary className="cursor-pointer font-medium text-text-primary">View README excerpt</summary>
                <pre className="mt-3 max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-background p-4 text-xs leading-relaxed text-text-primary">{report.readme_excerpt}</pre>
              </details>
            )}
          </Section>
        )}
      </div>
      <div className="space-y-4">
        {topFolders.length > 0 && (
          <Section title="Repository structure">
            <p className={muted}>Browse the largest top-level folders in the file index.</p>
            <ul className="mt-2 divide-y divide-border">
              {topFolders.map(([folder, count]) => (
                <li key={folder}>
                  <button type="button" onClick={() => onBrowse(folder)} className="flex w-full items-center justify-between gap-3 py-2 text-left text-sm text-primary hover:underline">
                    <span className="flex min-w-0 items-center gap-2"><Icon name="folder" /><code className="break-all">{folder === '.' ? 'Root files' : folder}</code></span>
                    <span className="shrink-0 text-xs text-text-muted">{count.toLocaleString()} files</span>
                  </button>
                </li>
              ))}
            </ul>
          </Section>
        )}
        <Section title="Languages and workspaces">
          <p className={muted}>Language sizes reflect GitHub’s repository-wide statistics. Workspaces come from manifests at this commit.</p>
          {totalBytes > 0 && (
            <ul className="my-4 space-y-3">
              {languages.slice(0, 8).map(([language, bytes]) => (
                <li key={language}>
                  <div className="mb-1 flex justify-between gap-2 text-xs text-text-primary">
                    <span>{language}</span><span>{new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 }).format(bytes / totalBytes)}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-background">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${bytes / totalBytes * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            {report.workspaces.length ? report.workspaces.map((workspace) => (
              <code key={workspace} className="break-all rounded-md border border-border px-2 py-1 text-xs">{workspace === '.' ? 'Repository root' : workspace}</code>
            )) : <p className={muted}>No recognized manifests in the indexed files.</p>}
          </div>
        </Section>
        <Section title="Open issues">
          <p className={muted}>Recent issues with beginner-friendly labels shown first.</p>
          {report.issues.length ? (
            <ul className="mt-2 divide-y divide-border">
              {report.issues.map((issue) => (
                <li key={issue.number} className="py-2 text-sm">
                  <GitHubLink url={issue.url}>#{issue.number} {issue.title}</GitHubLink>
                  {issue.labels.length > 0 && <p className="mt-1 break-words text-xs text-text-muted">{issue.labels.join(' · ')}</p>}
                  <button className="mt-1 text-xs font-semibold text-primary hover:underline" type="button" onClick={() => onPlanIssue(issue)}>
                    Plan a contribution <span className="sr-only">for issue {issue.number}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : <p className={`${muted} mt-2`}>No issues returned for this report.</p>}
          <p className="mt-3 text-sm"><GitHubLink url={`${report.url}/issues`}>Browse GitHub issues ↗</GitHubLink></p>
        </Section>
      </div>
    </div>
  );
}

function FileBrowser({ report, onFocus, initialDirectory }: {
  report: RepositoryReport;
  onFocus: (path: string) => void;
  initialDirectory: string;
}) {
  const [query, setQuery] = useState('');
  const [role, setRole] = useState('');
  const [directory, setDirectory] = useState(initialDirectory);
  const [page, setPage] = useState(1);
  const roles = Array.from(new Set(report.files.map((file) => file.role))).sort();
  const results = useMemo(() => report.files.filter((file) =>
    (!directory || (directory === '.' ? !file.path.includes('/') : file.path.startsWith(`${directory}/`)))
    && (!role || file.role === role)
    && file.path.toLowerCase().includes(query.trim().toLowerCase()),
  ), [report.files, query, role, directory]);
  const pageSize = 40;
  const pageCount = Math.max(1, Math.ceil(results.length / pageSize));
  return (
    <Section title="File browser">
      <div className="mb-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_12rem]">
        <input aria-label="Search file paths" type="search" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Search file paths" className={field} />
        <select aria-label="File role" className={field} value={role} onChange={(event) => { setRole(event.target.value); setPage(1); }}>
          <option value="">All file roles</option>
          {roles.map((value) => <option key={value}>{value}</option>)}
        </select>
      </div>
      {directory && (
        <button type="button" className={`${secondary} mb-3`} onClick={() => { setDirectory(''); setPage(1); }}>
          <Icon name="close" /> Clear folder filter ({directory === '.' ? 'root' : directory})
        </button>
      )}
      <p className={muted} role="status">{results.length.toLocaleString()} matching files</p>
      <FileList files={results.slice((page - 1) * pageSize, page * pageSize)} onFocus={onFocus} />
      {pageCount > 1 && (
        <div className="mt-4 flex items-center justify-between gap-2">
          <button className={secondary} type="button" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span className={muted}>Page {page} of {pageCount}</span>
          <button className={secondary} type="button" disabled={page === pageCount} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}
    </Section>
  );
}

function downloadReport(report: RepositoryReport, answers: GuideEntry[]) {
  const markdown = [
    `# ${report.name}`,
    report.description ?? '',
    `Repository: ${report.url}\nRevision: ${report.revision}\nCommit: ${report.commit}`,
    '## Reading order',
    ...report.reading_order.map((file) => `- ${file.role}: ${file.path}\n  ${file.url}`),
    '## Open issues',
    ...report.issues.map((issue) => `- #${issue.number} ${issue.title}\n  ${issue.url}`),
    ...report.notices,
    ...answers.flatMap((entry) => [
      `## ${entry.question}`, entry.answer, 'Sources',
      ...entry.sources.map((file, index) => `- [${index + 1}] ${file.path}\n  ${file.url}`),
    ]),
  ].join('\n\n');
  const url = URL.createObjectURL(new Blob([markdown], { type: 'text/markdown;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${report.name.replace('/', '-')}-${report.commit.slice(0, 7)}.md`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function GitHubAnalyzer() {
  const [params] = useSearchParams();
  const [repository, setRepository] = useState(() => params.get('repo') || '');
  const [ref, setRef] = useState('');
  const [report, setReport] = useState<RepositoryReport | null>(null);
  const [tab, setTab] = useState<Tab>('Overview');
  const [browseDirectory, setBrowseDirectory] = useState('');
  const [analysisError, setAnalysisError] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [question, setQuestion] = useState('');
  const [focusPath, setFocusPath] = useState<string | null>(null);
  const [answers, setAnswers] = useState<GuideEntry[]>([]);
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState('');

  async function analyze(input: string, revision: string) {
    setAnalyzing(true);
    setAnalysisError('');
    try {
      const result = await analyzeRepository(input.trim(), revision.trim());
      setReport(result);
      setTab('Overview');
      setBrowseDirectory('');
      setAnswers([]);
      setQuestion('');
      setFocusPath(null);
      setAskError('');
    } catch (error) {
      setAnalysisError(repositoryError(error, 'Could not analyze this repository. Try again.'));
    } finally {
      setAnalyzing(false);
    }
  }

  function submitAnalysis(event: FormEvent) {
    event.preventDefault();
    if (!analyzing && !asking && repository.trim().length >= 3) void analyze(repository, ref);
  }

  async function ask(input: string) {
    const text = input.trim();
    if (!report || asking || analyzing || text.length < 3) return;
    setQuestion(text);
    setAsking(true);
    setAskError('');
    try {
      const result = await askRepository(report, text, focusPath);
      setAnswers((previous) => [{ ...result, question: text }, ...previous]);
      setQuestion('');
    } catch (error) {
      setAskError(repositoryError(error, 'Could not get an answer. Try again.'));
    } finally {
      setAsking(false);
    }
  }

  function focusFile(path: string) {
    setFocusPath(path);
    setTab('AI guide');
  }

  function planIssue(issue: RepositoryReport['issues'][number]) {
    setFocusPath(null);
    setQuestion(`Help me plan a first contribution for GitHub issue #${issue.number} (“${issue.title.slice(0, 180)}”). Use the repository excerpts and issue title. Tell me what to confirm in the issue discussion, how to get set up, which files and tests to inspect, and what to include in a pull request. Flag assumptions and missing details.`);
    setTab('AI guide');
  }

  return (
    <Layout activePage="github-analyzer" title="GitHub Analyzer">
      <div className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-8 sm:py-10">
        <section className="rounded-2xl border border-border bg-surface p-5 sm:p-8">
          <div className="mb-5 flex items-start gap-4">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Icon name="account_tree" /></span>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-text-primary sm:text-3xl">GitHub Analyzer</h1>
              <p className={`${muted} mt-1`}>Explore a public repository, find your starting files, and ask questions about its code.</p>
            </div>
          </div>
          <form className="grid items-end gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto]" onSubmit={submitAnalysis}>
            <label className="space-y-1 text-sm font-semibold text-text-primary">
              <span>Repository</span>
              <input className={field} type="text" value={repository} onChange={(event) => setRepository(event.target.value)} placeholder="https://github.com/pallets/flask" required maxLength={280} autoCapitalize="none" spellCheck={false} />
            </label>
            <label className="space-y-1 text-sm font-semibold text-text-primary">
              <span>Branch, tag, or commit <span className="font-normal text-text-muted">(optional)</span></span>
              <input className={field} value={ref} onChange={(event) => setRef(event.target.value)} placeholder="Default branch" maxLength={200} spellCheck={false} />
            </label>
            <button type="submit" className={primary} disabled={analyzing || asking || repository.trim().length < 3}>
              <Icon name="search" />{analyzing ? 'Analyzing…' : 'Analyze repository'}
            </button>
          </form>
          {!report && (
            <button type="button" className="mt-3 text-sm font-medium text-primary hover:underline disabled:opacity-50" disabled={analyzing} onClick={() => {
              setRepository('pallets/flask'); setRef(''); void analyze('pallets/flask', '');
            }}>
              Try pallets/flask
            </button>
          )}
          {analyzing && <p className={`${muted} mt-3`} role="status">Reading repository metadata and files from GitHub…</p>}
          {analysisError && <p className="mt-3 rounded-lg bg-red-500/10 p-3 text-sm text-text-primary" role="alert">{analysisError}</p>}
        </section>

        {report && (
          <>
            <section className={panel}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-xl font-bold"><GitHubLink url={report.url}>{report.name} ↗</GitHubLink></h2>
                  {report.description && <p className={`${muted} mt-1 break-words`}>{report.description}</p>}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link to={`/projects?${new URLSearchParams({ repo: report.name, ref: report.commit })}`} className={secondary}>Build a project like this</Link>
                  <button type="button" className={secondary} onClick={() => downloadReport(report, answers)}><Icon name="download" /> Export Markdown</button>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm text-text-muted">
                <span>{report.stars.toLocaleString()} stars</span><span>{report.forks.toLocaleString()} forks</span>
                <span>{report.file_count.toLocaleString()} indexed files</span>
                {report.license && <span>{report.license}</span>}
                {report.archived && <span>Archived</span>}
                <span className="break-all">{report.revision} · <GitHubLink url={`${report.url}/commit/${report.commit}`}><code>{report.commit.slice(0, 7)}</code></GitHubLink></span>
              </div>
              {report.notices.length > 0 && <ul className={`${muted} mt-3 list-disc space-y-1 pl-5`}>{report.notices.map((notice) => <li key={notice}>{notice}</li>)}</ul>}
            </section>
            <nav aria-label="Repository sections" className="flex flex-wrap gap-2">
              {tabNames.map((name) => (
                <button type="button" key={name} aria-pressed={tab === name} onClick={() => {
                  if (name === 'Files' && tab !== 'Files') setBrowseDirectory('');
                  setTab(name);
                }} className={tab === name ? primary : secondary}>{name}</button>
              ))}
            </nav>
            {tab === 'Overview' && <Overview report={report} onFocus={focusFile} onPlanIssue={planIssue} onBrowse={(directory) => {
              setBrowseDirectory(directory);
              setTab('Files');
            }} />}
            {tab === 'Files' && <FileBrowser report={report} onFocus={focusFile} initialDirectory={browseDirectory} />}
            {tab === 'AI guide' && (
              <Section title="Ask about this repository">
                <p className={muted}>Answers use selected file excerpts from commit <code>{report.commit.slice(0, 7)}</code>. Each question is handled independently.</p>
                <div className="my-4 flex flex-wrap gap-2">
                  {prompts.map((prompt) => <button type="button" className={secondary} disabled={asking || analyzing} key={prompt.label} onClick={() => { void ask(prompt.question); }}>{prompt.label}</button>)}
                </div>
                {focusPath && (
                  <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
                    <span className="break-all text-text-muted">Focus file <code>{focusPath}</code></span>
                    <button className={secondary} type="button" onClick={() => setFocusPath(null)} aria-label="Remove file focus" disabled={asking}>Remove</button>
                  </div>
                )}
                <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); void ask(question); }}>
                  <label className="block space-y-1 text-sm font-semibold text-text-primary">
                    <span>Your question</span>
                    <textarea value={question} className={field} rows={3} maxLength={1500} placeholder="Where does the app handle an incoming request?" onChange={(event) => setQuestion(event.target.value)} disabled={asking} required />
                  </label>
                  <button type="submit" className={primary} disabled={asking || analyzing || question.trim().length < 3}>
                    <Icon name="auto_awesome" />{asking ? 'Reading the code…' : 'Ask AI'}
                  </button>
                </form>
                {asking && <p role="status" className={`${muted} mt-3`}>Finding relevant files and preparing your answer…</p>}
                {askError && <p role="alert" className="mt-3 rounded-lg bg-red-500/10 p-3 text-sm text-text-primary">{askError}</p>}
                <div className="mt-5 space-y-4" aria-live="polite">
                  {answers.map((entry, index) => (
                    <article className="rounded-lg border border-border bg-background p-4" key={answers.length - index}>
                      <h3 className="mb-3 break-words font-semibold text-text-primary">{entry.question}</h3>
                      <div className="space-y-3 break-words text-sm leading-relaxed text-text-primary [&_h1]:font-semibold [&_h2]:font-semibold [&_h3]:font-semibold [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5 [&_pre]:overflow-auto [&_pre]:rounded [&_pre]:border [&_pre]:border-border [&_pre]:p-3">
                        <ReactMarkdown remarkPlugins={[remarkGfm]} disallowedElements={['a', 'img']} unwrapDisallowed>{entry.answer}</ReactMarkdown>
                      </div>
                      <details className="mt-4 border-t border-border pt-3 text-sm" open>
                        <summary className="cursor-pointer font-semibold text-text-primary">Source files</summary>
                        <ol className="mt-2 list-decimal space-y-1 pl-5">
                          {entry.sources.map((file) => <li key={file.path}><GitHubLink url={file.url}><code>{file.path}</code></GitHubLink></li>)}
                        </ol>
                      </details>
                    </article>
                  ))}
                </div>
              </Section>
            )}
          </>
        )}
      </div>
    </Layout>
  );
}
