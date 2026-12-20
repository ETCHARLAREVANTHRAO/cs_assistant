import { useEffect, useState } from 'react';
import { api } from '../services/api';
import { base, Icon, Pending, useHub } from './shared';
import NeuralLab from './NeuralLab';

type Params = Record<string, number | number[]>;
type Trace = {
  steps: {
    state: { values?: number[]; left?: number; right?: number; mid?: number; loss?: number };
    explanation: string;
    highlighted_elements?: number[];
  }[];
  metrics: Record<string, number | string>;
  parameters: Params;
};
type Run = { id: string; metrics: Trace['metrics']; parameters: Params };
const fmt = (n: number | string) => (typeof n === 'number' ? Number(n.toFixed(4)) : n);
function InputPanel({
  tool,
  path,
  defaults,
  slug,
  lab,
}: {
  tool: string;
  path: string;
  defaults: Params;
  slug: string;
  lab: boolean;
}) {
  const [fields, setFields] = useState(
    Object.fromEntries(Object.entries(defaults).map(([k, v]) => [k, String(v)])),
  );
  const [trace, setTrace] = useState<Trace>();
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(950);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const saved = useHub<Run[]>(lab ? '/lab-sessions?key=' + tool : '');
  async function execute(input: Params) {
    setPlaying(false);
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post<Trace>(base + path + '/execute', input);
      setTrace(data);
      setIndex(0);
    } catch {
      setError('Check the input range and try again. Binary search needs ascending values.');
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void execute(defaults);
  }, [defaults]);
  const step = trace?.steps[index];
  const last = (trace?.steps.length ?? 1) - 1;
  useEffect(() => {
    if (!playing) return;
    if (index === last) {
      setPlaying(false);
      return;
    }
    const timer = setTimeout(() => setIndex(index + 1), speed);
    return () => clearTimeout(timer);
  }, [index, playing, speed, last]);
  useEffect(() => {
    if (!trace || index !== last) return;
    api
      .post(base + '/me/learning-events', {
        slug,
        event: lab ? 'lab' : 'visualized',
        event_id: crypto.randomUUID(),
      })
      .then(() => window.dispatchEvent(new Event('hub-progress')))
      .catch(() => setError('Progress could not be saved.'));
  }, [trace, index, last, lab, slug]);
  const values = step?.state.values ?? [];
  const peak = Math.max(...values.map(Math.abs), 0.001);
  const losses = trace?.steps.map((s) => s.state.loss ?? 0) ?? [];
  const header =
    tool === 'gradient-descent'
      ? 'Minimize (x − 2)²'
      : tool === 'attention'
        ? 'Attention weights · one query'
        : 'Array trace';
  function submit() {
    const params: Params = {};
    for (const [k, v] of Object.entries(fields)) {
      const list = v.split(',').map((s) => (s.trim() ? Number(s) : NaN));
      if (list.some((x) => !Number.isFinite(x)) || (!Array.isArray(defaults[k]) && list.length !== 1)) {
        setError('Enter numeric values. Separate list entries with commas.');
        return;
      }
      params[k] = Array.isArray(defaults[k]) ? list : list[0];
    }
    void execute(params);
  }
  return (
    <section className="kha kh-stack">
      <div className="kh-card kh-stack">
        <div className="kh-between">
          <h3 className="kh-title">{header}</h3>
          <span className="kh-mono">
            Step {index + 1} of {last + 1}
          </span>
        </div>
        <div className="kha-row">
          {Object.entries(fields).map(([k, v]) => (
            <label key={k} className="kha-field">
              {k.replaceAll('_', ' ')}
              <input
                className="kh-input"
                value={v}
                maxLength={300}
                onChange={(e) => setFields({ ...fields, [k]: e.target.value })}
              />
            </label>
          ))}
          <button disabled={busy} className="kh-btn" onClick={submit}>
            Run
          </button>
        </div>
        <p className="kh-desc">
          {tool === 'gradient-descent'
            ? 'Choose a learning rate above 0 and up to 1, with 1–100 iterations.'
            : tool === 'attention'
              ? 'Enter 2–12 scores from −20 to 20. Try a temperature from 0.1 to 5.'
              : 'Enter up to 32 integers separated by commas.'}
        </p>
        {error && <p role="alert">{error}</p>}
        {step && trace && (
          <>
            <div className="kha-plot">
              {tool === 'gradient-descent' ? (
                <svg viewBox="0 0 520 160" role="img" aria-label="Loss by iteration">
                  <path d="M10 5V150H510" fill="none" stroke="currentColor" />
                  <polyline
                    points={losses
                      .slice(0, index + 1)
                      .map(
                        (loss, i) =>
                          10 + (500 * i) / last + ',' + (150 - (140 * loss) / Math.max(0.000001, ...losses)),
                      )
                      .join(' ')}
                    fill="none"
                    stroke="var(--kh-accent)"
                    strokeWidth="3"
                  />
                </svg>
              ) : (
                values.map((n, i) => {
                  const outside = i < (step.state.left ?? 0) || i > (step.state.right ?? values.length);
                  const mark = step.highlighted_elements?.includes(i);
                  return (
                    <div className="kha-bar" key={i} style={{ opacity: outside ? 0.38 : 1 }}>
                      <span>
                        {step.state.mid === i
                          ? 'mid'
                          : step.state.left === i
                            ? 'left'
                            : step.state.right === i
                              ? 'right'
                              : ' '}
                      </span>
                      <strong
                        className={mark ? 'active' : ''}
                        style={{ height: 35 + (Math.abs(n) / peak) * 90 }}
                      >
                        {fmt(n)}
                      </strong>
                      <small>{i}</small>
                    </div>
                  );
                })
              )}
            </div>
            <p className="kha-block" aria-live="polite">
              {step.explanation}
            </p>
            <input
              type="range"
              aria-label="Current step"
              min={0}
              max={last}
              value={index}
              onChange={(e) => {
                setIndex(+e.target.value);
                setPlaying(false);
              }}
            />
            <div className="kha-row">
              <button
                className="kh-btn secondary"
                aria-label="Reset"
                onClick={() => {
                  setIndex(0);
                  setPlaying(false);
                }}
              >
                <Icon name="restart_alt" />
              </button>
              <button
                className="kh-btn secondary"
                disabled={!index}
                aria-label="Previous step"
                onClick={() => {
                  setPlaying(false);
                  setIndex(index - 1);
                }}
              >
                <Icon name="skip_previous" />
              </button>
              <button
                className="kh-btn"
                onClick={() => {
                  if (index === last) setIndex(0);
                  setPlaying(!playing);
                }}
              >
                {playing ? 'Pause' : 'Play'}
              </button>
              <button
                className="kh-btn secondary"
                disabled={index >= last}
                aria-label="Next step"
                onClick={() => {
                  setPlaying(false);
                  setIndex(index + 1);
                }}
              >
                <Icon name="skip_next" />
              </button>
              <select
                aria-label="Playback speed"
                className="kh-input"
                value={speed}
                onChange={(e) => setSpeed(+e.target.value)}
              >
                <option value="1900">0.5×</option>
                <option value="950">1×</option>
                <option value="475">2×</option>
                <option value="120">8×</option>
              </select>
            </div>
            <div className="kha-row">
              {Object.entries(trace.metrics).map(([k, v]) => (
                <span className="kh-mono" key={k}>
                  {k} · {fmt(v)}
                </span>
              ))}
            </div>
            {lab && (
              <button
                className="kh-btn secondary"
                onClick={async () => {
                  try {
                    await api.post(base + path + '/sessions', trace.parameters);
                    saved.retry();
                  } catch {
                    setError('Could not save this run.');
                  }
                }}
              >
                Save experiment
              </button>
            )}
          </>
        )}
      </div>
      {lab && !!saved.data?.length && (
        <section className="kh-card kh-stack">
          <h3 className="kh-title">Compare experiments</h3>
          {saved.data.map((r) => (
            <button
              className="kha-choice"
              key={r.id}
              onClick={() => {
                setFields(Object.fromEntries(Object.entries(r.parameters).map(([k, v]) => [k, String(v)])));
                void execute(r.parameters);
              }}
            >
              <Icon name="replay" />
              {Object.entries({ ...r.parameters, ...r.metrics })
                .map(([k, v]) => k + ' ' + (Array.isArray(v) ? v.join(', ') : fmt(v)))
                .join(' · ')}
            </button>
          ))}
        </section>
      )}
    </section>
  );
}
export default function Experiment({ slug, lab }: { slug: string; lab: boolean }) {
  const tool = ['transformer-architecture', 'attention-mechanism'].includes(slug)
    ? 'attention'
    : slug === 'linear-regression'
      ? 'gradient-descent'
      : slug;
  const path = (lab ? '/labs/' : '/visualizers/') + tool;
  const config = useHub<{ default_input: Params }>(slug === 'neural-networks' ? '' : path);
  if (slug === 'neural-networks') return <NeuralLab />;
  return config.data ? (
    <InputPanel defaults={config.data.default_input} {...{ tool, path, slug, lab }} />
  ) : (
    <Pending {...config} />
  );
}
