import { useState } from 'react';
import type { FormEvent } from 'react';
import Layout from '../components/Layout';
import { FormattedMessage } from '../components/FormattedMessage';
import { useAuth } from '../context/AuthContext';
import { aiCustomTool, aiExamMentor, aiQuizGenerator, aiRevisionPlan, aiTutor } from '../services/api';

type ToolKey = 'tutor' | 'quiz' | 'mentor' | 'revision' | 'custom';
type CustomTool = { name: string; instructions: string };
type SavedTool = CustomTool & { id: string };

const fieldClass = 'w-full rounded-xl border border-border bg-surface-container-lowest px-4 py-2.5 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/40';
const toolButtonClass = 'rounded-lg border border-border px-3 py-2 text-xs font-semibold text-text-primary hover:bg-surface-container disabled:opacity-50';

function readSavedTools(key: string): SavedTool[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(saved) ? saved.filter((item): item is SavedTool =>
      item != null && typeof item.id === 'string' && typeof item.name === 'string'
      && typeof item.instructions === 'string') : [];
  } catch {
    return [];
  }
}

function CustomToolFields({ storageKey, draft, input, selectedId, onDraft, onInput, onSelect }: {
  storageKey: string;
  draft: CustomTool;
  input: string;
  selectedId: string;
  onDraft: (tool: CustomTool) => void;
  onInput: (input: string) => void;
  onSelect: (id: string) => void;
}) {
  const [saved, setSaved] = useState(() => readSavedTools(storageKey));
  const [status, setStatus] = useState('');

  function store(next: SavedTool[]) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setSaved(next);
      return true;
    } catch {
      setStatus('This browser could not save your tools.');
      return false;
    }
  }

  function selectTool(id: string) {
    const selected = saved.find((item) => item.id === id);
    onSelect(id);
    onDraft(selected ? { name: selected.name, instructions: selected.instructions } : { name: '', instructions: '' });
    setStatus('');
  }

  function saveTool() {
    const tool = { id: selectedId || crypto.randomUUID(), name: draft.name.trim(), instructions: draft.instructions.trim() };
    if (!tool.name || !tool.instructions) return;
    const next = selectedId ? saved.map((item) => item.id === selectedId ? tool : item) : [...saved, tool];
    if (store(next)) {
      onSelect(tool.id);
      setStatus('Tool saved in this browser.');
    }
  }

  function removeTool() {
    if (!store(saved.filter((item) => item.id !== selectedId))) return;
    selectTool('');
    setStatus('Saved tool removed.');
  }

  return (
    <div className="space-y-3">
      <label className="block space-y-1 text-sm font-medium text-text-primary">
        <span>Saved tools</span>
        <select className={fieldClass} value={selectedId} onChange={(event) => selectTool(event.target.value)}>
          <option value="">New tool</option>
          {saved.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      <p className="text-xs text-text-muted">Saved tools are available in this browser for your account.</p>
      <label className="block space-y-1 text-sm font-medium text-text-primary">
        <span>Tool name</span>
        <input className={fieldClass} required maxLength={80} value={draft.name}
          placeholder="e.g. SQL Practice Coach" onChange={(event) => onDraft({ ...draft, name: event.target.value })} />
      </label>
      <label className="block space-y-1 text-sm font-medium text-text-primary">
        <span>Instructions</span>
        <textarea className={fieldClass} required rows={4} maxLength={6000} value={draft.instructions}
          placeholder="e.g. Give me three SQL exercises based on my topic. Include hints and omit the solutions."
          onChange={(event) => onDraft({ ...draft, instructions: event.target.value })} />
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={toolButtonClass} onClick={saveTool}
          disabled={!draft.name.trim() || !draft.instructions.trim()}>Save tool</button>
        {selectedId && <button type="button" className={toolButtonClass} onClick={removeTool}>Remove saved tool</button>}
        <span role="status" className="text-xs text-text-muted">{status}</span>
      </div>
      <label className="block space-y-1 text-sm font-medium text-text-primary">
        <span>Input for this run (optional)</span>
        <textarea className={fieldClass} rows={3} maxLength={12000} value={input}
          placeholder="e.g. LEFT JOIN and NULL values" onChange={(event) => onInput(event.target.value)} />
      </label>
    </div>
  );
}

const TOOL_INFOS: Record<ToolKey, { title: string; subtitle: string; icon: string; buttonLabel: string }> = {
  tutor: {
    title: 'AI Concept Tutor',
    subtitle: 'Deep conceptual explanations with mathematical proofs, edge cases, and GATE CS tricks.',
    icon: 'school',
    buttonLabel: 'Explain Topic',
  },
  quiz: {
    title: 'AI Quiz Generator',
    subtitle: 'Dynamically synthesize fresh practice questions tailored to your chosen difficulty.',
    icon: 'quiz',
    buttonLabel: 'Generate Practice Questions',
  },
  mentor: {
    title: 'GATE Exam Mentor',
    subtitle: 'Ask questions about preparation strategy, subject balance, or exam anxiety.',
    icon: 'psychology',
    buttonLabel: 'Consult Mentor',
  },
  revision: {
    title: 'Dynamic Revision Plan',
    subtitle: 'Produce structured daily schedules with spaced repetition for your target topics.',
    icon: 'event_repeat',
    buttonLabel: 'Build Revision Schedule',
  },
  custom: {
    title: 'Custom Tool Builder',
    subtitle: 'Write reusable instructions for an AI tool and run it with your own input.',
    icon: 'construction',
    buttonLabel: 'Run Custom Tool',
  },
};

export default function AIFeatures() {
  const { currentUser } = useAuth();
  const [tool, setTool] = useState<ToolKey>('tutor');
  const [topic, setTopic] = useState('Operating Systems: Banker’s Deadlock Avoidance Algorithm');
  const [level, setLevel] = useState('GATE Aspirant / Advanced');
  const [count, setCount] = useState(5);
  const [difficulty, setDifficulty] = useState('Medium / Hard');
  const [concern, setConcern] = useState('I am scoring low in Theory of Computation and Compiler Design. How should I prioritize my remaining 60 days?');
  const [days, setDays] = useState(7);
  const [answer, setAnswer] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [customDraft, setCustomDraft] = useState<CustomTool>({ name: '', instructions: '' });
  const [customInput, setCustomInput] = useState('');
  const [selectedCustomId, setSelectedCustomId] = useState('');

  async function run(event: FormEvent) {
    event.preventDefault();
    if (loading) return;
    if (tool === 'custom' && (!customDraft.name.trim() || !customDraft.instructions.trim())) {
      setError('Enter a name and instructions for your tool.');
      return;
    }
    setLoading(true);
    setError('');
    setAnswer('');
    try {
      const res = tool === 'tutor'
        ? await aiTutor({ topic, level })
        : tool === 'quiz'
          ? await aiQuizGenerator({ topic, count, difficulty })
          : tool === 'mentor'
            ? await aiExamMentor({ concern })
            : tool === 'revision'
              ? await aiRevisionPlan({ days, target: topic })
              : await aiCustomTool({
                name: customDraft.name.trim(),
                instructions: customDraft.instructions.trim(),
                input: customInput.trim(),
              });
      setAnswer(res.answer);
    } catch (e: any) {
      const detail: unknown = e?.response?.data?.detail;
      setError(typeof detail === 'string' ? detail : 'AI generation failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleCopy() {
    if (!answer) return;
    try {
      await navigator.clipboard.writeText(answer);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Could not copy the response. You can select and copy the text directly.');
    }
  }

  const activeToolConfig = TOOL_INFOS[tool];

  return (
    <Layout activePage="ai" title="AI Study Tools">
      <div className="max-w-container-max mx-auto px-4 md:px-gutter pb-16 flex flex-col gap-8">
        
        {/* Resq.io Ambient Hero Header */}
        <div className="relative rounded-3xl p-6 sm:p-8 resq-hero-dark text-white border border-indigo-500/20 overflow-hidden shadow-2xl">
          <div className="resq-beam" />
          <div className="resq-beam-right" />

          <div className="relative z-10 max-w-2xl">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight gradient-text">
              AI Study Tools
            </h1>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {(Object.keys(TOOL_INFOS) as ToolKey[]).map((key) => {
            const item = TOOL_INFOS[key];
            const isActive = tool === key;
            return (
              <button
                key={key}
                type="button"
                disabled={loading}
                aria-pressed={isActive}
                onClick={() => { setTool(key); setAnswer(''); setError(''); setCopied(false); }}
                className={`p-4 rounded-2xl border text-left transition-all flex flex-col justify-between group cursor-pointer ${
                  isActive
                    ? 'border-primary bg-primary/10 shadow-glow-sm'
                    : 'border-border bg-surface hover:border-primary/40'
                }`}
              >
                <div className="flex items-center gap-2.5 mb-2">
                  <div className={`w-8 h-8 rounded-xl flex items-center justify-center transition-colors ${
                    isActive ? 'bg-primary text-white' : 'bg-surface-container text-text-muted group-hover:text-primary'
                  }`}>
                    <span className="material-symbols-outlined text-base">{item.icon}</span>
                  </div>
                  <span className={`text-xs font-bold ${isActive ? 'text-primary' : 'text-text-primary'}`}>
                    {item.title}
                  </span>
                </div>
                <p className="text-[11px] text-text-muted line-clamp-2 leading-relaxed">
                  {item.subtitle}
                </p>
              </button>
            );
          })}
        </div>

        {/* Main Workstation */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* Tool Form */}
          <div className="lg:col-span-5 bg-surface rounded-3xl border border-border shadow-soft p-6 flex flex-col gap-5">
            <div>
              <h2 className="text-base font-bold text-text-primary flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-lg">{activeToolConfig.icon}</span>
                {activeToolConfig.title}
              </h2>
              <p className="text-xs text-text-muted mt-0.5">{activeToolConfig.subtitle}</p>
            </div>

            <form onSubmit={run} className="space-y-4">
              {tool === 'custom' && currentUser && (
                <CustomToolFields key={currentUser.uid} storageKey={`study-tools:${currentUser.uid}`}
                  draft={customDraft} input={customInput} selectedId={selectedCustomId}
                  onDraft={setCustomDraft} onInput={setCustomInput} onSelect={setSelectedCustomId} />
              )}
              {(tool === 'tutor' || tool === 'quiz' || tool === 'revision') && (
                <div>
                  <label className="text-xs font-bold text-text-primary mb-1.5 block">
                    {tool === 'revision' ? 'Target Subject / Module' : 'Topic or Concept'}
                  </label>
                  <input
                    type="text"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="e.g. Virtual Memory Paging & TLB"
                    className="w-full rounded-xl border border-border bg-surface-container-lowest px-4 py-2.5 text-xs text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary"
                  />
                </div>
              )}

              {tool === 'tutor' && (
                <div>
                  <label className="text-xs font-bold text-text-primary mb-1.5 block">
                    Depth / Preparation Level
                  </label>
                  <input
                    type="text"
                    value={level}
                    onChange={(e) => setLevel(e.target.value)}
                    placeholder="e.g. GATE Aspirant, Beginner, or Advanced"
                    className="w-full rounded-xl border border-border bg-surface-container-lowest px-4 py-2.5 text-xs text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary"
                  />
                </div>
              )}

              {tool === 'quiz' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-text-primary mb-1.5 block">Question Count</label>
                    <input
                      type="number"
                      min={1}
                      max={15}
                      value={count}
                      onChange={(e) => setCount(Number(e.target.value))}
                      className="w-full rounded-xl border border-border bg-surface-container-lowest px-4 py-2.5 text-xs text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-text-primary mb-1.5 block">Difficulty</label>
                    <input
                      type="text"
                      value={difficulty}
                      onChange={(e) => setDifficulty(e.target.value)}
                      placeholder="e.g. Medium / Hard"
                      className="w-full rounded-xl border border-border bg-surface-container-lowest px-4 py-2.5 text-xs text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary"
                    />
                  </div>
                </div>
              )}

              {tool === 'mentor' && (
                <div>
                  <label className="text-xs font-bold text-text-primary mb-1.5 block">
                    Preparation Concern or Strategic Question
                  </label>
                  <textarea
                    rows={4}
                    value={concern}
                    onChange={(e) => setConcern(e.target.value)}
                    placeholder="Describe your current syllabus status, weak areas, or time constraints..."
                    className="w-full rounded-xl border border-border bg-surface-container-lowest p-3 text-xs text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary leading-relaxed"
                  />
                </div>
              )}

              {tool === 'revision' && (
                <div>
                  <label className="text-xs font-bold text-text-primary mb-1.5 block">
                    Revision Window (Days)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={days}
                    onChange={(e) => setDays(Number(e.target.value))}
                    className="w-full rounded-xl border border-border bg-surface-container-lowest px-4 py-2.5 text-xs text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-primary to-indigo-600 text-white font-bold text-xs shadow-glow-sm hover:shadow-glow-md active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {loading ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Generating…</span>
                  </>
                ) : (
                  <>
                    <span className="material-symbols-outlined text-base">auto_awesome</span>
                    <span>{activeToolConfig.buttonLabel}</span>
                  </>
                )}
              </button>
            </form>
          </div>

          {/* AI Response Display Canvas */}
          <div className="min-w-0 lg:col-span-7 flex flex-col gap-4" aria-busy={loading}>
            {error && (
              <div role="alert" className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-xs flex items-center gap-2">
                <span className="material-symbols-outlined text-base">error</span>
                <span>{error}</span>
              </div>
            )}

            {answer ? (
              <div className="bg-surface rounded-3xl border border-border shadow-soft p-6 flex flex-col gap-4">
                <div className="flex items-center justify-between pb-3 border-b border-border/60">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                    <span className="text-xs font-bold text-text-primary">AI Response</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-container hover:bg-surface-container-high text-text-muted hover:text-text-primary text-xs font-semibold transition-all cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-sm">
                      {copied ? 'check' : 'content_copy'}
                    </span>
                    <span>{copied ? 'Copied' : 'Copy Response'}</span>
                  </button>
                </div>

                <FormattedMessage content={answer} />
              </div>
            ) : (
              <div className="bg-surface rounded-3xl border border-dashed border-border/80 p-12 text-center flex flex-col items-center justify-center min-h-[300px]">
                <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-3">
                  <span className="material-symbols-outlined text-2xl">auto_awesome</span>
                </div>
                <h3 className="text-sm font-bold text-text-primary mb-1">Awaiting Generation</h3>
                <p className="text-xs text-text-muted max-w-xs">
                  Fill in the form and choose {activeToolConfig.buttonLabel}.
                </p>
              </div>
            )}
          </div>

        </div>

      </div>
    </Layout>
  );
}
