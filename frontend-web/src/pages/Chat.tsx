import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import Layout from '../components/Layout';
import MyDocsPanel from '../components/MyDocsPanel';
import {
  getDocuments,
  sendChatMessage,
  sendLocalChatMessage,
  type AIEngine,
  type DocumentDetails,
  type KnowledgeMode,
} from '../services/api';
import { useAuth } from '../context/AuthContext';
import { FormattedMessage } from '../components/FormattedMessage';
import { RoadmapCard } from '../components/RoadmapCard';

import { Composer } from './chat/Composer';
import { openChatSource } from './chat/sourceNavigation';
import { LearningCards, QuickActions, Welcome } from './chat/Dashboard';
import { Wave } from './chat/Wave';
import './chat/chat.css';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'error';
  content: string;
  sources?: string[];
  timestamp?: string;
  roadmap?: any;
}

const KNOWLEDGE_MODES: Array<{
  key: KnowledgeMode;
  label: string;
  icon: string;
  desc: string;
}> = [
  {
    key: 'hybrid',
    label: 'Best Answer',
    icon: 'auto_awesome',
    desc: 'Combines official GATE PYQ library + your personal notes',
  },
  {
    key: 'server',
    label: 'GATE Library',
    icon: 'verified',
    desc: '15+ years of verified GATE CSE questions and answer keys',
  },
  {
    key: 'local',
    label: 'My Docs',
    icon: 'folder_shared',
    desc: 'Strictly searches your uploaded PDFs, DOCX, and lecture notes',
  },
];

const AI_ENGINES: Array<{
  key: AIEngine;
  label: string;
  icon: string;
}> = [
  { key: 'cloud', label: 'Cloud AI (Groq Llama 3.3)', icon: 'cloud' },
  { key: 'desktop-local', label: 'Local Offline Model', icon: 'terminal' },
];

interface QuickPrompt {
  subject: string;
  icon: string;
  tag: string;
  color: string;
  prompt: string;
}

const GATE_QUICK_PROMPTS: QuickPrompt[] = [
  {
    subject: 'Algorithms & DS',
    icon: 'account_tree',
    tag: 'Complexity & Recurrence',
    color: 'from-blue-500/10 to-indigo-500/10 border-blue-500/20 text-blue-600 dark:text-blue-400',
    prompt: 'Explain the Master Theorem cases for divide-and-conquer recurrences with step-by-step GATE examples.',
  },
  {
    subject: 'Operating Systems',
    icon: 'memory',
    tag: 'Virtual Memory & Deadlocks',
    color: 'from-purple-500/10 to-pink-500/10 border-purple-500/20 text-purple-600 dark:text-purple-400',
    prompt:
      'How does Multi-level Paging reduce page table size? Calculate physical address translation for a 32-bit system.',
  },
  {
    subject: 'Computer Networks',
    icon: 'lan',
    tag: 'TCP/IP & Routing',
    color: 'from-emerald-500/10 to-teal-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400',
    prompt:
      'Compare Slow Start and Congestion Avoidance algorithms in TCP Reno with sliding window diagram explanations.',
  },
  {
    subject: 'DBMS',
    icon: 'database',
    tag: 'Normalization & SQL',
    color: 'from-amber-500/10 to-orange-500/10 border-amber-500/20 text-amber-600 dark:text-amber-400',
    prompt:
      'Given relation R(A,B,C,D,E) with FDs, test whether it is in 3NF or BCNF and explain lossless join decomposition.',
  },
  {
    subject: 'Theory of Computation',
    icon: 'auto_graph',
    tag: 'DFA, NFA & Decidability',
    color: 'from-cyan-500/10 to-sky-500/10 border-cyan-500/20 text-cyan-600 dark:text-cyan-400',
    prompt:
      'Give the step-by-step procedure to minimize a DFA using Myhill-Nerode table filling method with an example.',
  },
  {
    subject: 'Computer Organization',
    icon: 'developer_board',
    tag: 'Pipelines & Cache',
    color: 'from-rose-500/10 to-red-500/10 border-rose-500/20 text-rose-600 dark:text-rose-400',
    prompt:
      'Calculate CPI and speedup of a 5-stage instruction pipeline considering branch penalties and data hazards.',
  },
];

export default function Chat() {
  const { currentUser } = useAuth();
  return <ChatWorkspace key={currentUser?.uid} userId={currentUser?.uid ?? 'anonymous'} />;
}

function ChatWorkspace({ userId }: { userId: string }) {
  const { currentUser } = useAuth();
  const [startIndex, setStartIndex] = useState(0);
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { state } = useLocation();
  const returning = state?.chatSource?.userId === userId ? state.chatSource : null;
  const isDesktopApp = window.location.protocol === 'file:';
  const availableEngines = isDesktopApp ? AI_ENGINES : AI_ENGINES.filter((engine) => engine.key === 'cloud');

  const storageKey = `chatHistory:${userId}`;
  const docsStorageKey = `chatInactiveDocs:${userId}`;
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [input, setInput] = useState<string>(returning?.draft ?? '');
  const [loading, setLoading] = useState(false);
  const [aiEngine, setAiEngine] = useState<AIEngine>('cloud');
  const [knowledgeMode, setKnowledgeMode] = useState<KnowledgeMode>(returning?.mode ?? 'hybrid');
  const [docsOpen, setDocsOpen] = useState(() => window.matchMedia('(min-width: 1024px)').matches);
  const [docs, setDocs] = useState<DocumentDetails[]>([]);
  const [docsLoading, setDocsLoading] = useState(true);
  const [docsError, setDocsError] = useState('');
  const [docsAttempt, setDocsAttempt] = useState(0);
  const [inactiveNames, setInactiveNames] = useState<string[]>(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(docsStorageKey) || '[]');
      return Array.isArray(stored) ? stored.filter((name) => typeof name === 'string') : [];
    } catch {
      return [];
    }
  });
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const docsToggleRef = useRef<HTMLButtonElement>(null);
  const activeDocNames = docs
    .filter(({ filename }) => !inactiveNames.includes(filename))
    .map(({ filename }) => filename);
  const selection = docsError ? [] : docs.length === 0 && knowledgeMode === 'server' ? undefined : activeDocNames;
  const generalOnly = selection?.length === 0;

  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(messages));
  }, [messages, storageKey]);

  useEffect(() => {
    try {
      localStorage.setItem(docsStorageKey, JSON.stringify(inactiveNames));
    } catch {
      // Selection remains usable for this session if browser storage is unavailable.
    }
  }, [docsStorageKey, inactiveNames]);

  useEffect(() => {
    let cancelled = false;
    setDocsLoading(true);
    setDocsError('');
    getDocuments(true)
      .then((result) => {
        if (!cancelled) {
          setDocs(
            result.document_details?.length
              ? result.document_details
              : result.documents.map((filename) => ({
                  filename,
                  size_bytes: null,
                  chunks: null,
                })),
          );
        }
      })
      .catch((error) => {
        if (!cancelled) setDocsError(error?.response?.data?.detail || 'Could not load your documents.');
      })
      .finally(() => {
        if (!cancelled) setDocsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [docsAttempt]);

  useEffect(() => {
    const feed = scrollRef.current;
    if (feed) feed.scrollTop = feed.scrollHeight;
  }, [messages, loading, startIndex]);

  useEffect(() => {
    if (returning) {
      // Consume the return state so a later refresh cannot revive a sent draft.
      setSearchParams({}, { replace: true });
      return;
    }
    const prompt = searchParams.get('prompt');
    if (!prompt) return;
    const filename = searchParams.get('doc');
    if (filename) {
      setInactiveNames((names) => names.filter((name) => name !== filename));
      setKnowledgeMode('local');
    }
    setInput(prompt);
    setSearchParams({}, { replace: true });
    textareaRef.current?.focus();
  }, [returning, searchParams, setSearchParams]);

  const handleSend = async (customPrompt?: string) => {
    const text = (customPrompt || input).trim();
    if (!text || loading || (aiEngine === 'cloud' && docsLoading)) return;

    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      if (aiEngine === 'desktop-local') {
        const res = await sendLocalChatMessage(text);
        const assistantMsg: ChatMessage = {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: res.reply,
          sources: ['Desktop local model weights'],
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
        setMessages((prev) => [...prev, assistantMsg]);
        return;
      }

      const res = await sendChatMessage(text, undefined, knowledgeMode, selection);
      const assistantMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: res.reply,
        sources: res.sources,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        roadmap: res.roadmap,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err: any) {
      const detail =
        err?.response?.data?.detail || 'Could not complete AI retrieval. Please verify your connection or retry.';
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: 'error',
          content: detail,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (!e.nativeEvent.isComposing && e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const clearChat = () => {
    if (window.confirm('Clear all conversation history?')) {
      setStartIndex(0);
      setMessages([]);
      localStorage.removeItem(storageKey);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  function handleDocumentUpload(doc: DocumentDetails) {
    setDocs((previous) =>
      [...previous.filter((item) => item.filename !== doc.filename), doc].sort((first, second) =>
        first.filename.localeCompare(second.filename),
      ),
    );
    setInactiveNames((names) => names.filter((name) => name !== doc.filename));
  }

  function handleDocumentDelete(filename: string) {
    setDocs((previous) => previous.filter((doc) => doc.filename !== filename));
    setInactiveNames((names) => names.filter((name) => name !== filename));
  }

  const docsStatus =
    aiEngine === 'desktop-local'
      ? 'The offline model uses its own knowledge.'
      : generalOnly
        ? 'Chat uses general knowledge while no documents are active.'
        : knowledgeMode === 'server' && docs.length > 0
          ? 'GATE Library mode searches the shared library. Choose My Docs or Best Answer to use these files.'
          : '';

  const reading = messages.length > startIndex || loading;
  const workspace = useRef<HTMLDivElement>(null);
  const previous = useRef<DOMRect | null>(null);

  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    const root = workspace.current;
    if (!viewport || !root) return;
    const fit = () => {
      if (viewport.scale !== 1) return;
      const available = viewport.height + viewport.offsetTop - root.getBoundingClientRect().top;
      root.style.maxHeight = Math.max(180, available) + 'px';
    };
    fit();
    viewport.addEventListener('resize', fit);
    viewport.addEventListener('scroll', fit);
    return () => {
      viewport.removeEventListener('resize', fit);
      viewport.removeEventListener('scroll', fit);
    };
  }, []);

  useLayoutEffect(() => {
    const root = workspace.current;
    if (!root) return;
    const composer = root.querySelector<HTMLElement>('.cs-composer')!;
    const update = () => {
      previous.current = composer.getBoundingClientRect();
    };
    const old = previous.current;
    update();
    if (old && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const dy = old.top - composer.getBoundingClientRect().top;
      composer.animate([{ transform: 'translateY(' + dy + 'px)' }, { transform: 'none' }], {
        duration: 420,
        easing: 'cubic-bezier(.2,.75,.2,1)',
      });
    }
    const resize = new ResizeObserver(update);
    resize.observe(root);
    resize.observe(composer);
    root.addEventListener('scroll', update);
    return () => {
      resize.disconnect();
      root.removeEventListener('scroll', update);
    };
  }, [reading]);

  const conversation = (
    <div ref={workspace} className={'cs-chat ' + (reading ? 'cs-reading' : 'cs-home')}>
      <Wave reading={reading} />
      <div className="cs-tools">
        <button
          onClick={() => setDocsOpen((open) => !open)}
          aria-expanded={docsOpen}
          aria-controls="my-docs-panel"
        >
          My Docs
        </button>
        {availableEngines.length > 1 && (
          <select
            value={aiEngine}
            onChange={(e) => setAiEngine(e.target.value as AIEngine)}
            className="text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-1 text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          >
            {availableEngines.map((e) => (
              <option key={e.key} value={e.key}>
                {e.label}
              </option>
            ))}
          </select>
        )}

        {reading && (
          <button
            disabled={loading}
            onClick={() => {
              setStartIndex(messages.length);
              setInput('');
            }}
          >
            New chat
          </button>
        )}
        {startIndex > 0 && <button onClick={() => setStartIndex(0)}>Show history</button>}
        {messages.length > 0 && (
          <button
            onClick={clearChat}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
            title="Clear current session"
          >
            <span className="material-symbols-outlined text-[15px]">delete_sweep</span>
            <span className="hidden sm:inline">Clear Chat</span>
          </button>
        )}
      </div>
      <div className="cs-greeting" aria-hidden={reading}>
        <Welcome
          name={currentUser?.displayName?.trim().split(/\s+/)[0] || currentUser?.email?.split('@')[0] || ''}
        />
      </div>
      {reading && (
        <div className="cs-feed" ref={scrollRef} role="log" aria-label="Conversation">
          <div className="w-full max-w-3xl mx-auto space-y-6">
            {/* Conversation Messages */}
            {messages.slice(startIndex).map((msg) => {
              if (msg.role === 'user') {
                return (
                  <div key={msg.id} className="flex justify-end w-full group">
                    <div className="max-w-[85%] sm:max-w-[75%] space-y-1">
                      <div className="cs-question text-white rounded-3xl rounded-tr-md px-5 py-3.5 shadow-md shadow-indigo-500/15">
                        <p className="text-[14px] leading-relaxed whitespace-pre-wrap font-medium">
                          {msg.content}
                        </p>
                      </div>
                      {msg.timestamp && (
                        <p className="text-[10px] text-right text-slate-400 pr-2">{msg.timestamp}</p>
                      )}
                    </div>
                  </div>
                );
              }

              if (msg.role === 'error') {
                return (
                  <div key={msg.id} className="flex justify-start w-full">
                    <div className="max-w-[90%] sm:max-w-[85%] bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 rounded-2xl p-4 text-rose-800 dark:text-rose-200">
                      <div className="flex items-center gap-2 text-xs font-bold text-rose-600 dark:text-rose-400 mb-1">
                        <span className="material-symbols-outlined text-[16px]">error</span>
                        <span>Retrieval Notice</span>
                      </div>
                      <p className="text-xs leading-relaxed">{msg.content}</p>
                    </div>
                  </div>
                );
              }

              return (
                <div key={msg.id} className="flex justify-start w-full group">
                  <div className="max-w-[95%] sm:max-w-[88%] space-y-2">
                    {/* Assistant Card with Subtle Border and Glow */}
                    <div className="cs-answer rounded-3xl rounded-tl-md border border-slate-200/90 dark:border-slate-800/90 shadow-sm p-5 sm:p-6 space-y-4">
                      {/* Top Header with Model Info & Actions */}
                      <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800/60">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-lg bg-gradient-to-tr from-indigo-600 to-purple-600 flex items-center justify-center text-white text-[13px]">
                            <span className="material-symbols-outlined text-[14px]">smart_toy</span>
                          </div>
                          <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                            My Assistant • GATE CS
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => copyToClipboard(msg.content, msg.id)}
                            className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            title="Copy response"
                          >
                            <span className="material-symbols-outlined text-[16px]">
                              {copiedId === msg.id ? 'check' : 'content_copy'}
                            </span>
                          </button>
                        </div>
                      </div>

                      {/* Sources Bar */}
                      {msg.sources && msg.sources.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 p-2 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800/60">
                          <span className="material-symbols-outlined text-[14px] text-indigo-500">menu_book</span>
                          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            Sources:
                          </span>
                          {msg.sources.map((src, idx) => (
                            <span
                              key={idx}
                              className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                            >
                              {src}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Content Body with Styled Markdown & Color Highlighting */}
                      <FormattedMessage content={msg.content} />

                      {/* Concept Roadmap for Academic Subjects */}
                      {msg.roadmap && (
                        <RoadmapCard roadmap={msg.roadmap} onSelectPrompt={(prompt) => handleSend(prompt)} />
                      )}

                      {/* Timestamp */}
                      {msg.timestamp && (
                        <div className="text-[10px] text-slate-400 pt-1">Generated at {msg.timestamp}</div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Loading Indicator */}
            {loading && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-900 shadow-md text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                  <span className="w-2 h-2 rounded-full bg-indigo-500 cs-thinking" />
                  <span>Synthesizing answer from knowledge base...</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      <Composer
        field={textareaRef}
        input={input}
        change={setInput}
        onKeyDown={handleKeyDown}
        send={() => handleSend()}
        disabled={!input.trim() || loading || (aiEngine === 'cloud' && docsLoading)}
        mode={knowledgeMode}
        modes={KNOWLEDGE_MODES}
        select={(mode) => {
          setKnowledgeMode(mode);
          openChatSource(mode, userId, input, navigate);
        }}
        status={
          aiEngine === 'desktop-local'
            ? 'Offline model'
            : docsLoading
              ? 'Loading documents…'
              : generalOnly
                ? 'General knowledge'
                : (KNOWLEDGE_MODES.find((m) => m.key === knowledgeMode)?.label ?? '')
        }
        tools={
          <button
            className="cs-attach"
            ref={docsToggleRef}
            type="button"
            aria-label="Attach files via My Docs"
            title="Upload files in My Docs"
            aria-controls="my-docs-panel"
            aria-expanded={docsOpen}
            onClick={() => {
              setDocsOpen(true);
              if (!docsLoading && !docsError)
                workspace.current?.parentElement
                  ?.querySelector<HTMLInputElement>('#my-docs-panel input[type=file]')
                  ?.click();
            }}
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              fill="none"
              aria-hidden="true"
            >
              <path d="M21 11 12 20a6 6 0 0 1-8-9l9-9a4 4 0 0 1 6 6l-9 9a2 2 0 0 1-3-3l8-8" />
            </svg>
          </button>
        }
      />
      {!reading && (
        <div className="cs-dashboard">
          <QuickActions
            explain={() => {
              if (!input.trim()) setInput('Explain ');
              textareaRef.current?.focus();
            }}
          />
          <LearningCards />
          <details className="cs-extras">
            <summary>Suggested Study Prompts &amp; High-Yield Topics</summary>
            {/* Subject Quick Starters (Resq Structured Cards) */}
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <div>
                  <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Suggested Study Prompts &amp; High-Yield Topics
                  </h2>
                  <p className="text-xs text-slate-400 dark:text-slate-500">
                    Click any prompt to instantly query the GATE AI Knowledge Base
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {GATE_QUICK_PROMPTS.map((item, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSend(item.prompt)}
                    className="group text-left p-4 rounded-2xl bg-white dark:bg-[#0f111e] border border-slate-200/80 dark:border-slate-800/80 hover:border-indigo-500/50 dark:hover:border-indigo-500/50 shadow-sm hover:shadow-md hover:shadow-indigo-500/5 transition-all duration-200 relative overflow-hidden"
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <span className="material-symbols-outlined text-[18px] text-indigo-500">{item.icon}</span>
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                          {item.subject}
                        </span>
                      </div>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                        {item.tag}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2 group-hover:text-slate-900 dark:group-hover:text-slate-100 transition-colors">
                      {item.prompt}
                    </p>
                    <div className="mt-3 flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 opacity-0 group-hover:opacity-100 transition-opacity">
                      <span>Run prompt</span>
                      <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="cs-info">
              <div className="space-y-4">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-[11px] font-semibold text-indigo-200">
                  <span className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse" />
                  <span>GATE Computer Science 2026 AI Assistant</span>
                </div>

                {/* Main Headline */}
                <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight break-words gradient-text">
                  Master Complex CS Concepts with Instant AI Clarity
                </h1>

                {/* Subtitle */}
                <p className="text-sm sm:text-base text-inherit leading-relaxed font-normal">
                  Ask anything across 15+ years of verified GATE CS papers, standardized university lecture notes,
                  or your personal uploaded documents.
                </p>

                {/* Quick CTA Actions */}
                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <Link
                    to="/learning"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-indigo-500 via-indigo-600 to-purple-600 text-inherit font-semibold text-xs shadow-lg shadow-indigo-500/30 hover:scale-[1.02] active:scale-[0.98] transition-all"
                  >
                    <span className="material-symbols-outlined text-[17px]">school</span>
                    <span>Explore Full Syllabus</span>
                  </Link>
                  <Link
                    to="/pyq"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/10 hover:bg-white/15 backdrop-blur-md border border-white/20 text-inherit font-semibold text-xs transition-all"
                  >
                    <span className="material-symbols-outlined text-[17px]">history_edu</span>
                    <span>Solve PYQs (2012–2026)</span>
                  </Link>
                </div>
              </div>

              {/* Floating Live Metrics Preview Card (Resq Dashboard Preview) */}
              <div className="mt-6 sm:mt-8 pt-5 sm:pt-6 border-t border-white/10 grid grid-cols-1 min-[380px]:grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 relative z-10">
                <div className="bg-white/5 backdrop-blur-md rounded-2xl p-3 border border-white/10">
                  <div className="flex items-center gap-2 text-indigo-400 text-xs font-medium">
                    <span className="material-symbols-outlined text-[16px]">library_books</span>
                    <span>GATE Library</span>
                  </div>
                  <p className="text-lg font-bold text-inherit mt-1">1,280+ Qs</p>
                  <p className="text-[10px] text-slate-400">Verified official keys</p>
                </div>

                <div className="bg-white/5 backdrop-blur-md rounded-2xl p-3 border border-white/10">
                  <div className="flex items-center gap-2 text-emerald-400 text-xs font-medium">
                    <span className="material-symbols-outlined text-[16px]">psychology</span>
                    <span>RAG Engine</span>
                  </div>
                  <p className="text-lg font-bold text-inherit mt-1">Supabase pgvector</p>
                  <p className="text-[10px] text-slate-400">FastEmbed ONNX 384d</p>
                </div>

                <div className="bg-white/5 backdrop-blur-md rounded-2xl p-3 border border-white/10">
                  <div className="flex items-center gap-2 text-purple-400 text-xs font-medium">
                    <span className="material-symbols-outlined text-[16px]">layers</span>
                    <span>Subjects Covered</span>
                  </div>
                  <p className="text-lg font-bold text-inherit mt-1">10 Core Subjects</p>
                  <p className="text-[10px] text-slate-400">Algorithms to TOC</p>
                </div>

                <div className="bg-white/5 backdrop-blur-md rounded-2xl p-3 border border-white/10">
                  <div className="flex items-center gap-2 text-cyan-400 text-xs font-medium">
                    <span className="material-symbols-outlined text-[16px]">speed</span>
                    <span>Inference</span>
                  </div>
                  <p className="text-lg font-bold text-inherit mt-1">&lt; 1.5s Response</p>
                  <p className="text-[10px] text-slate-400">Ultra-low latency</p>
                </div>
              </div>
            </div>
          </details>
        </div>
      )}
    </div>
  );

  return (
    <Layout activePage="chat" title="Chat">
      <div className="relative flex h-full">
        {conversation}
        <MyDocsPanel
          open={docsOpen}
          docs={docs}
          inactiveNames={inactiveNames}
          loading={docsLoading}
          loadError={docsError}
          status={docsStatus}
          onRetry={() => setDocsAttempt((attempt) => attempt + 1)}
          onClose={() => {
            setDocsOpen(false);
            docsToggleRef.current?.focus();
          }}
          onSelectionChange={setInactiveNames}
          onUpload={handleDocumentUpload}
          onDelete={handleDocumentDelete}
        />
      </div>
    </Layout>
  );
}
