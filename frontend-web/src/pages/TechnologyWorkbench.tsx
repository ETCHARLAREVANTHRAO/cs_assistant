import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import Layout from '../components/Layout';
import { projects } from '../services/projectCatalog';
import { repositoryError } from '../services/githubAnalyzer';
import { generateTechnologyGuide, type GuideMode } from '../services/technologyWorkbench';
import { concepts, debuggingCases, learningPaths, locateAddress, simulateQueue, simulateReservation } from '../services/technologyLabs';

const panel = 'rounded-2xl border border-border bg-surface p-5 sm:p-6';
const field = 'w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-text-primary focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20';
const text = 'text-sm leading-relaxed text-text-muted';
const button = 'rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50';
const outline = 'rounded-lg border border-border px-3 py-2 text-sm font-semibold text-text-primary hover:border-primary hover:text-primary';
const link = 'text-sm font-semibold text-primary hover:underline';

const guides: Record<GuideMode, { title: string; brief: string; label: string; placeholder: string; action: string }> = {
  stack: {
    title: 'Stack Explorer',
    brief: 'Enter a technology name or paste a manifest to learn what each piece does and what to practice first.',
    label: 'Technology or dependency manifest',
    placeholder: 'Example: PostgreSQL and Redis, or a package.json excerpt',
    action: 'Explain this stack',
  },
  docs: {
    title: 'Documentation Guide',
    brief: 'Paste the relevant documentation and describe what you want to build. Get a reading path and implementation checks.',
    label: 'Documentation excerpt',
    placeholder: 'Paste the sections that describe the API, configuration, or example you are using.',
    action: 'Build a reading guide',
  },
  paper: {
    title: 'Paper to Prototype',
    brief: 'Paste an abstract or method excerpt and turn one paper claim into a small, measurable experiment.',
    label: 'Abstract or method excerpt',
    placeholder: 'Paste the paper title and the passage that describes a claim or method.',
    action: 'Plan the prototype',
  },
};
const tabs = [
  ['stack', guides.stack.title], ['docs', guides.docs.title], ['paper', guides.paper.title],
  ['debug', 'Debugging Lab'], ['design', 'System Design Lab'], ['deploy', 'Deployment Lab'], ['concepts', 'Concepts in Code'],
  ['paths', 'Career Paths'],
] as const;
type Tab = typeof tabs[number][0];

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return <section className={panel}><h2 className="mb-3 text-lg font-semibold text-text-primary">{title}</h2>{children}</section>;
}

function Guide({ mode }: { mode: GuideMode }) {
  const config = guides[mode];
  const [material, setMaterial] = useState('');
  const [goal, setGoal] = useState('');
  const [result, setResult] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function generate(event: FormEvent) {
    event.preventDefault();
    if (busy || material.trim().length < 3) return;
    setBusy(true);
    setError('');
    setResult('');
    try {
      setResult(await generateTechnologyGuide(mode, material.trim(), goal.trim()));
    } catch (failure) {
      setError(repositoryError(failure, 'Could not generate this guide. Try again.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel title={config.title}>
      <p className={text}>{config.brief}</p>
      {mode === 'stack' && <p className="mt-2"><Link className={link} to="/github-analyzer">Explore the stack of a GitHub repo ↗</Link></p>}
      {mode === 'paper' && <p className="mt-2"><Link className={link} to="/research">Find a paper in the Research Hub ↗</Link></p>}
      <form className="my-4 space-y-3" onSubmit={generate}>
        <label className="block space-y-1 text-sm font-medium text-text-primary">
          <span>{config.label}</span>
          <textarea className={field} rows={8} required maxLength={12000} value={material} onChange={(event) => setMaterial(event.target.value)} placeholder={config.placeholder} disabled={busy} />
        </label>
        <p className="text-right text-xs text-text-muted">{material.length.toLocaleString()} / 12,000 characters</p>
        <label className="block space-y-1 text-sm font-medium text-text-primary">
          <span>Your goal (optional)</span>
          <input className={field} value={goal} maxLength={500} onChange={(event) => setGoal(event.target.value)} placeholder="What would you like to learn or build?" disabled={busy} />
        </label>
        <button type="submit" className={button} disabled={busy || material.trim().length < 3}>{busy ? 'Preparing your guide…' : config.action}</button>
      </form>
      {busy && <p className={text} role="status">Preparing a guide from the material you provided…</p>}
      {error && <p className="rounded-lg bg-red-500/10 p-3 text-sm text-text-primary" role="alert">{error}</p>}
      {result && (
        <section className="space-y-3 rounded-lg border border-border bg-background p-4 text-sm leading-relaxed text-text-primary [&_h2]:font-semibold [&_h3]:font-semibold [&_ol]:list-decimal [&_ol]:pl-5 [&_pre]:overflow-auto [&_ul]:list-disc [&_ul]:pl-5" aria-label="Generated guide">
          <ReactMarkdown remarkPlugins={[remarkGfm]} disallowedElements={['a', 'img']} unwrapDisallowed>{result}</ReactMarkdown>
        </section>
      )}
    </Panel>
  );
}

function DebuggingLab() {
  const [caseId, setCaseId] = useState(debuggingCases[0].id);
  const [attempt, setAttempt] = useState<number | null>(null);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const exercise = debuggingCases.find((item) => item.id === caseId) ?? debuggingCases[0];

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <Panel title="Debugging cases">
        <p className={`${text} mb-3`}>{Object.values(checked).filter(Boolean).length} of {debuggingCases.length} solved</p>
        <div className="space-y-2">
          {debuggingCases.map((item) => (
            <button type="button" key={item.id} aria-pressed={item.id === caseId} className={`${item.id === caseId ? button : outline} block w-full text-left`} onClick={() => {
              setCaseId(item.id);
              setAttempt(null);
            }}>
              {item.title} {checked[item.id] && <span aria-label="solved">✓</span>}
            </button>
          ))}
        </div>
      </Panel>
      <Panel title={exercise.title}>
        <p className="mb-2 text-xs font-semibold text-primary">{exercise.skill}</p>
        <p className={text}>{exercise.incident}</p>
        <pre className="my-4 overflow-auto rounded-lg border border-border bg-background p-4 text-xs leading-relaxed text-text-primary"><code>{exercise.code}</code></pre>
        <details key={caseId} className="mb-4">
          <summary className={`${link} cursor-pointer`}>Inspect the trace</summary>
          <p className={`${text} mt-2`}>{exercise.trace}</p>
        </details>
        <p className="mb-2 text-sm font-semibold text-text-primary">Which change fixes the cause?</p>
        <ul className="space-y-2">
          {exercise.options.map((option, index) => (
            <li key={option}>
              <button type="button" aria-pressed={attempt === index} className={`${attempt === index ? button : outline} w-full text-left`} onClick={() => {
                setAttempt(index);
                if (index === exercise.correct) setChecked((previous) => ({ ...previous, [caseId]: true }));
              }}>{option}</button>
            </li>
          ))}
        </ul>
        {attempt !== null && (
          <div role="status" className="mt-4 space-y-2 rounded-lg bg-background p-4">
            {attempt === exercise.correct
              ? <><p className="text-sm font-semibold text-text-primary">Correct</p><p className={text}>{exercise.explanation}</p><p className={text}><strong>Regression test</strong> {exercise.regression}</p></>
              : <p className={text}>Try again. Use the trace to identify which state or ordering allows the failure.</p>}
          </div>
        )}
      </Panel>
    </div>
  );
}

function Slider({ label, value, max, onChange }: { label: string; value: number; max: number; onChange: (value: number) => void }) {
  return (
    <label className="block space-y-1 text-sm font-medium text-text-primary">
      <span className="flex justify-between gap-2"><span>{label}</span><output>{value}</output></span>
      <input type="range" min="0" max={max} value={value} onChange={(event) => onChange(Number(event.target.value))} className="w-full accent-primary" />
    </label>
  );
}

function QueueLab() {
  const [arrivals, setArrivals] = useState(10);
  const [capacity, setCapacity] = useState(6);
  const [limit, setLimit] = useState(16);
  const result = simulateQueue(arrivals, capacity, limit);
  const rejected = result.reduce((total, step) => total + step.rejected, 0);
  const scale = Math.max(1, ...result.map((step) => step.queued));
  return (
    <Panel title="Queue under load">
      <p className={text}>Work arrives in batches for ten steps. Workers process up to their capacity each step. The queue keeps up to the waiting limit and rejects the overflow.</p>
      <div className="my-4 grid gap-4 md:grid-cols-3">
        <Slider label="Arrivals per step" value={arrivals} max={30} onChange={setArrivals} />
        <Slider label="Worker capacity per step" value={capacity} max={30} onChange={setCapacity} />
        <Slider label="Waiting limit" value={limit} max={100} onChange={setLimit} />
      </div>
      <p className={`${text} mb-3`} role="status">Total rejected across ten steps <strong>{rejected}</strong></p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-80 text-left text-sm text-text-primary">
          <thead><tr className="border-b border-border"><th scope="col" className="py-2 pr-3">Step</th><th scope="col">Processed</th><th scope="col">Waiting</th><th scope="col">Rejected</th></tr></thead>
          <tbody>{result.map((step) => (
            <tr key={step.step} className="border-b border-border">
              <th scope="row" className="py-2 pr-3">{step.step}</th><td>{step.processed}</td>
              <td className="pr-3"><div className="flex items-center gap-2"><span>{step.queued}</span><span aria-hidden="true" className="h-1.5 w-16 rounded-full bg-background"><span className="block h-full rounded-full bg-primary" style={{ width: `${100 * step.queued / scale}%` }} /></span></div></td>
              <td>{step.rejected}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <p className="mt-3"><Link to="/projects/job-queue" className={link}>Build a background job queue ↗</Link></p>
    </Panel>
  );
}

function ReservationLab() {
  const [protect, setProtect] = useState(false);
  const [delayA, setDelayA] = useState(2);
  const [delayB, setDelayB] = useState(3);
  const result = simulateReservation(protect, delayA, delayB);
  return (
    <Panel title="One ticket, two buyers">
      <p className={text}>Both buyers read that the same ticket is available at time zero. Change their write delay and see what happens when the server checks the ticket again during the write.</p>
      <div className="my-4 grid gap-4 sm:grid-cols-2">
        <Slider label="Buyer A write delay" value={delayA} max={10} onChange={setDelayA} />
        <Slider label="Buyer B write delay" value={delayB} max={10} onChange={setDelayB} />
      </div>
      <label className="mb-4 flex items-center gap-2 text-sm text-text-primary">
        <input type="checkbox" className="accent-primary" checked={protect} onChange={(event) => setProtect(event.target.checked)} />
        Atomically confirm only if the ticket is still available
      </label>
      <ol className="list-decimal space-y-2 pl-5 text-sm text-text-primary" aria-live="polite">
        {result.map((request) => <li key={request.buyer}>Time {request.delay} · Buyer {request.buyer} · {request.result}</li>)}
      </ol>
      <p className={`${text} mt-3`}>{protect ? 'One write succeeds. The other receives a conflict and can tell the buyer the ticket has sold.' : 'Both buyers receive confirmation for the same ticket. The check they performed at read time was already out of date at write time.'}</p>
    </Panel>
  );
}

function DeploymentLab() {
  const [guarded, setGuarded] = useState(true);
  const [active, setActive] = useState<'v1' | 'healthy-v2' | 'unhealthy-v2'>('v1');
  const [candidateHealthy, setCandidateHealthy] = useState(false);
  const [events, setEvents] = useState(['v1 serves traffic and returns HTTP 200.']);
  const canRollback = active !== 'v1';

  function release() {
    if (guarded && !candidateHealthy) {
      setEvents((previous) => ['v2 readiness returned HTTP 503. Traffic stayed on v1.', ...previous.slice(0, 7)]);
      return;
    }
    setActive(candidateHealthy ? 'healthy-v2' : 'unhealthy-v2');
    setEvents((previous) => [candidateHealthy
      ? 'v2 is serving traffic and returns HTTP 200.'
      : 'Traffic moved to v2. Requests now return HTTP 503.', ...previous.slice(0, 7)]);
  }

  function rollback() {
    setActive('v1');
    setEvents((previous) => ['Rolled back to v1. The health check returned HTTP 200.', ...previous.slice(0, 7)]);
  }

  return (
    <Panel title="Release and rollback drill">
      <p className={text}>Simulate deploying v2 over a healthy v1. Try releasing with a failing readiness check, then repeat with the check required.</p>
      <div className="my-4 grid gap-2 text-sm text-text-primary">
        <label className="flex items-center gap-2"><input type="checkbox" className="accent-primary" checked={candidateHealthy} onChange={(event) => setCandidateHealthy(event.target.checked)} disabled={canRollback} /> v2 passes its readiness check</label>
        <label className="flex items-center gap-2"><input type="checkbox" className="accent-primary" checked={guarded} onChange={(event) => setGuarded(event.target.checked)} disabled={canRollback} /> Require readiness before routing traffic</label>
      </div>
      <div className="flex flex-wrap gap-2">
        <button className={button} type="button" onClick={release} disabled={canRollback}>Release v2</button>
        <button className={`${outline} disabled:opacity-50`} type="button" onClick={rollback} disabled={!canRollback}>Roll back to v1</button>
      </div>
      <p className="mt-4 text-sm font-semibold text-text-primary" role="status">Serving {canRollback ? 'v2' : 'v1'} · HTTP {active === 'unhealthy-v2' ? 503 : 200}</p>
      <ul className="mt-2 space-y-1 text-sm text-text-muted" aria-label="Release events">
        {events.map((event, index) => <li key={index}>{event}</li>)}
      </ul>
      <p className="mt-4"><Link className={link} to="/projects/deploy-status">Build and deploy a status monitor ↗</Link></p>
    </Panel>
  );
}

function AddressExample() {
  const [address, setAddress] = useState(8197);
  const [frame, setFrame] = useState(7);
  const result = locateAddress(address, 4096, frame);
  return (
    <div className="my-3 grid gap-2 rounded-lg border border-border p-3">
      <Slider label="Virtual address" value={address} max={16384} onChange={setAddress} />
      <Slider label="Mapped frame" value={frame} max={15} onChange={setFrame} />
      <p className={text} role="status">Virtual page {result.page} · Offset {result.offset} · Physical address {result.physical}</p>
    </div>
  );
}

function Concepts() {
  const [query, setQuery] = useState('');
  const results = concepts.filter((concept) =>
    [concept.name, concept.area, concept.connection].join(' ').toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <div className="space-y-4">
      <input type="search" aria-label="Search concepts" className={field} placeholder="Search a concept or software use case" value={query} onChange={(event) => setQuery(event.target.value)} />
      {!results.length && <p className={panel}>No concepts match this search.</p>}
      <div className="grid gap-4 md:grid-cols-2">
        {results.map((concept) => (
          <Panel key={concept.name} title={concept.name}>
            <p className="mb-2 text-xs font-semibold text-primary">{concept.area}</p>
            <p className={text}>{concept.explanation}</p>
            <div className="my-3 rounded-lg bg-background p-3"><p className={text}>{concept.example}</p></div>
            {concept.name === 'Virtual memory' && <AddressExample />}
            <p className={text}><strong>Where it appears</strong> {concept.connection}</p>
            <p className="mt-3"><Link to={concept.link} className={link}>{concept.linkText} ↗</Link></p>
          </Panel>
        ))}
      </div>
    </div>
  );
}

function Paths() {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {learningPaths.map((path) => (
        <Panel key={path.title} title={path.title}>
          <p className={text}>{path.focus}</p>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-text-primary">
            {path.projects.map((projectId) => {
              const project = projects.find((item) => item.id === projectId);
              if (!project) return null;
              return <li key={projectId}><Link className={link} to={`/projects/${project.id}`}>{project.title}</Link> · {project.hours} hours</li>;
            })}
          </ol>
        </Panel>
      ))}
    </div>
  );
}

function WorkbenchContent({ tab }: { tab: Tab }) {
  switch (tab) {
    case 'stack':
    case 'docs':
    case 'paper':
      return <Guide key={tab} mode={tab} />;
    case 'debug':
      return <DebuggingLab />;
    case 'design':
      return <div className="space-y-4"><ReservationLab /><QueueLab /></div>;
    case 'deploy':
      return <DeploymentLab />;
    case 'concepts':
      return <Concepts />;
    case 'paths':
      return <Paths />;
  }
}

export default function TechnologyWorkbench() {
  const [search, setSearch] = useSearchParams();
  const tab = tabs.find(([id]) => id === search.get('tool'))?.[0] ?? 'stack';

  return (
    <Layout activePage="technology-workbench" title="Technology Workbench">
      <div className="mx-auto max-w-6xl space-y-4 px-4 py-6 sm:px-8 sm:py-10">
        <header className={panel}>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary sm:text-3xl">Technology Workbench</h1>
          <p className={`${text} mt-1`}>Learn a stack, debug a failure, or test a design before building it in Project Studio.</p>
        </header>
        <nav aria-label="Technology tools" className="flex flex-wrap gap-2">
          {tabs.map(([id, title]) => (
            <button type="button" className={id === tab ? button : outline} aria-pressed={id === tab} key={id} onClick={() => setSearch({ tool: id })}>
              {title}
            </button>
          ))}
        </nav>
        <WorkbenchContent tab={tab} />
      </div>
    </Layout>
  );
}
