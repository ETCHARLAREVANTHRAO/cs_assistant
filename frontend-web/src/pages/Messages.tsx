import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { isAxiosError } from 'axios';
import { useSearchParams } from 'react-router-dom';
import Layout from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import {
  findMembers, getHistory, getMember, markThreadRead, refreshInbox,
  reportMessage, respondToRequest, sendMessage, setMemberBlocked, useInbox,
  type HistoryPage, type Member, type Message, type Thread,
} from '../services/messages';

const primary = 'inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50';
const secondary = 'rounded-xl px-3 py-2 font-semibold text-indigo-700 hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-950';
const muted = 'text-slate-500 dark:text-slate-400';

function timestamp(iso: string) {
  const date = new Date(iso);
  return date.toLocaleString(undefined, {
    ...(date.toDateString() === new Date().toDateString() ? {} : { month: 'short', day: 'numeric' }),
    hour: 'numeric', minute: '2-digit',
  });
}

function Avatar({ name }: { name: string }) {
  const initials = name.split(/\s+/).slice(0, 2).map(word => word[0]).join('');
  return <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-indigo-100 font-bold uppercase text-indigo-700 dark:bg-indigo-950 dark:text-indigo-200">{initials || '?'}</span>;
}

function MemberSearch({ onSelect }: { onSelect: (member: Member) => void }) {
  const [query, setQuery] = useState('');
  const [members, setMembers] = useState<Member[]>();
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const results = await findMembers(query.trim(), controller.signal);
        if (!controller.signal.aborted) setMembers(results);
      } catch {
        if (!controller.signal.aborted) setError('Could not find members. Please try again.');
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  return <>
    <div className="px-4 pb-3">
      <input
        autoFocus type="search" placeholder="Search members by name" aria-label="Search members"
        value={query} maxLength={80}
        onChange={e => { setQuery(e.target.value); setMembers(undefined); setError(''); }}
        className="w-full rounded-xl border-slate-200 bg-slate-50 text-sm focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-900"
      />
    </div>
    <div className="min-h-0 flex-1 overflow-y-auto px-2">
      {members?.map(member => (
        <button key={member.id} onClick={() => onSelect(member)}
          className="flex w-full items-center gap-3 rounded-xl p-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800">
          <Avatar name={member.name} />
          <span className="min-w-0 flex-1 truncate font-semibold">{member.name}</span>
          <span aria-hidden="true" className="material-symbols-outlined text-indigo-500">arrow_forward</span>
        </button>
      ))}
      {!members?.length && <p role="status" className={`p-5 text-center ${muted}`}>
        {error || (members ? 'No members found.' : 'Searching…')}
      </p>}
    </div>
  </>;
}

function isRequest(thread: Thread) {
  return thread.status === 'pending' && thread.incoming;
}

function Inbox() {
  const [params, setParams] = useSearchParams();
  const userId = params.get('user');
  const [searching, setSearching] = useState(false);
  const [requests, setRequests] = useState(false);
  const [unblockError, setUnblockError] = useState('');
  const inbox = useInbox();
  const threads = inbox?.data?.threads;
  const active = threads?.find(thread => thread.member.id === userId);
  const visible = threads?.filter(thread => isRequest(thread) === requests);
  const requestCount = threads?.filter(isRequest).length ?? 0;

  function select(member: Member) {
    setSearching(false);
    setRequests(!!threads?.some(thread => thread.member.id === member.id && isRequest(thread)));
    setParams({ user: member.id });
  }

  function back() {
    setParams({});
  }

  async function unblock(id: string) {
    setUnblockError('');
    try {
      await setMemberBlocked(id, false);
    } catch {
      setUnblockError('Could not unblock this member. Please try again.');
    }
  }

  return (
    <div className="mx-auto h-full max-w-7xl md:p-5">
      <div className="flex h-full overflow-hidden border-slate-200 bg-white text-sm text-slate-900 dark:border-slate-800 dark:bg-[#111322] dark:text-slate-100 md:rounded-2xl md:border md:shadow-soft">
        <section className={`${userId ? 'hidden md:flex' : 'flex'} w-full flex-col border-slate-200 dark:border-slate-800 md:w-80 md:shrink-0 md:border-r lg:w-96`}>
          <div className="flex items-center justify-between p-4">
            <h2 className="text-lg font-bold tracking-tight">{searching ? 'New message' : 'Inbox'}</h2>
            <button type="button" className={searching ? secondary : primary} onClick={() => setSearching(!searching)}>
              {!searching && <span aria-hidden="true" className="material-symbols-outlined text-lg">edit_square</span>}
              {searching ? 'Cancel' : 'New message'}
            </button>
          </div>
          {searching ? <MemberSearch onSelect={select} /> : <>
            <div className="mx-4 mb-3 grid grid-cols-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-900">
              {['Conversations', 'Requests'].map((label, i) => (
                <button key={label} aria-pressed={requests === !!i} onClick={() => setRequests(!!i)}
                  className={`rounded-lg py-2 text-xs font-semibold ${requests === !!i ? 'bg-white text-indigo-700 shadow-sm dark:bg-slate-700 dark:text-indigo-200' : muted}`}>
                  {label}{i === 1 && requestCount > 0 && ` (${requestCount})`}
                </button>
              ))}
            </div>
            {inbox?.error && <div role="status" className="px-4 text-rose-600">{inbox.error} <button className={secondary} onClick={refreshInbox}>Retry</button></div>}
            <div className="min-h-0 flex-1 overflow-y-auto px-2">
              {visible?.map(thread => (
                <button key={thread.id} onClick={() => select(thread.member)} aria-current={active?.id === thread.id}
                  className={`flex w-full items-center gap-3 rounded-xl p-3 text-left ${active?.id === thread.id ? 'bg-indigo-50 dark:bg-indigo-950/70' : 'hover:bg-slate-50 dark:hover:bg-slate-800'}`}>
                  <Avatar name={thread.member.name} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-1">
                      <span className="truncate font-semibold">{thread.member.name}</span>
                      <time className={`shrink-0 text-[11px] ${muted}`}>{timestamp(thread.updated_at)}</time>
                    </span>
                    <span className="mt-1 flex items-center gap-2">
                      <span className={`flex-1 truncate text-xs ${thread.unread ? 'font-semibold' : muted}`}>
                        {thread.status === 'declined' ? 'Request declined' : thread.last_text}
                      </span>
                      {!!thread.unread && <span className="rounded-full bg-indigo-600 px-1.5 text-xs font-bold text-white">{thread.unread}</span>}
                    </span>
                  </span>
                </button>
              ))}
              {!visible?.length && !inbox?.error && <p className={`px-4 py-8 text-center ${muted}`}>
                {!threads ? 'Loading messages…' : requests ? 'No pending requests.' : 'No conversations yet. Start a new message to connect with a member.'}
              </p>}
            </div>
            {!!inbox?.data?.blocked?.length && (
              <details className="max-h-48 overflow-y-auto border-t border-slate-200 p-4 dark:border-slate-800">
                <summary className="cursor-pointer font-semibold">Blocked members ({inbox.data.blocked.length})</summary>
                {unblockError && <p role="alert" className="text-rose-600">{unblockError}</p>}
                {inbox.data.blocked.map(member => (
                  <div key={member.id} className="flex items-center justify-between gap-2 pt-2">
                    <span className="truncate">{member.name}</span>
                    <button className={secondary} onClick={() => unblock(member.id)}>Unblock</button>
                  </div>
                ))}
              </details>
            )}
          </>}
        </section>
        {!userId ? (
          <section className="hidden flex-1 place-content-center justify-items-center bg-slate-50/60 text-center dark:bg-slate-950/30 md:grid">
            <span className="material-symbols-outlined mb-4 rounded-2xl bg-indigo-100 p-4 text-3xl text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300" aria-hidden="true">forum</span>
            <h2 className="text-xl font-bold tracking-tight">Private messages</h2>
            <p className={`mt-2 max-w-xs ${muted}`}>Choose a conversation or search for someone in the community.</p>
          </section>
        ) : threads ? (
          <Conversation key={userId} userId={userId} summary={active} back={back}
            onDecision={accepted => { setRequests(!accepted); if (!accepted) back(); }} />
        ) : (
          <div className="p-4">
            <button className={secondary} onClick={back}>Back to inbox</button>
            {inbox?.error || 'Loading conversation…'}
          </div>
        )}
      </div>
    </div>
  );
}

export default function Messages() {
  const { currentUser } = useAuth();
  return (
    <Layout activePage="messages" title="Messages">
      <Inbox key={currentUser?.uid} />
    </Layout>
  );
}

interface ConversationProps {
  userId: string;
  summary?: Thread;
  back: () => void;
  onDecision: (accepted: boolean) => void;
}

function ReportMessage({ threadId, messageId }: { threadId: string; messageId: string }) {
  const [state, setState] = useState<'idle' | 'open' | 'sending' | 'sent' | 'failed'>('idle');
  const [reason, setReason] = useState('');

  async function submit() {
    setState('sending');
    try {
      await reportMessage(threadId, messageId, reason.trim());
      setState('sent');
    } catch {
      setState('failed');
    }
  }

  if (state === 'idle') return <button className="px-1 text-xs hover:underline" onClick={() => setState('open')}>Report</button>;
  if (state === 'sent') return <span role="status" className="text-xs">Reported</span>;
  return (
    <form className="mt-2 max-w-xs space-y-2 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-700"
      onSubmit={e => { e.preventDefault(); void submit(); }}>
      <p>Share this message and your reason with moderators.</p>
      <textarea autoFocus aria-label="Reason for reporting" value={reason} onChange={e => setReason(e.target.value)}
        maxLength={500} placeholder="What happened?" required
        className="block w-full rounded-lg border-slate-300 text-sm dark:border-slate-700 dark:bg-slate-900" />
      {state === 'failed' && <p role="alert" className="text-rose-600">Could not send your report. Please retry.</p>}
      <button disabled={state === 'sending' || !reason.trim()} className={primary}>Submit report</button>
      <button type="button" className={secondary} disabled={state === 'sending'} onClick={() => setState('idle')}>Cancel</button>
    </form>
  );
}

function Conversation({ userId, summary, back, onDecision }: ConversationProps) {
  const [recipient, setRecipient] = useState<Member>();
  const [history, setHistory] = useState<HistoryPage>();
  const [older, setOlder] = useState<Message[]>([]);
  const [firstPage, setFirstPage] = useState(true);
  const [revision, setRevision] = useState(0);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  const anchor = useRef<number | null>(null);
  const nearBottom = useRef(true);
  const threadId = summary?.id ?? history?.thread.id;
  const member = summary?.member ?? recipient;
  const thread = history?.thread ?? summary;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      try {
        if (threadId) {
          const page = await getHistory(threadId, signal);
          if (signal.aborted) return;
          setHistory(page);
          setRecipient(page.thread.member);
          if (page.thread.unread && !document.hidden && page.messages.length) {
            await markThreadRead(threadId, page.messages.at(-1)!.id);
            refreshInbox();
          }
        } else {
          const person = await getMember(userId, signal);
          if (!signal.aborted) setRecipient(person);
        }
        if (!signal.aborted) setLoadError('');
      } catch (error) {
        if (signal.aborted) return;
        if (isAxiosError(error) && error.response?.status === 404) {
          setHistory(undefined);
          setOlder([]);
          setRecipient(undefined);
          setLoadError('This conversation is unavailable.');
        } else {
          setLoadError('Could not load this conversation.');
        }
      }
    }
    void load();
    return () => controller.abort();
  }, [userId, threadId, summary?.updated_at, summary?.status, summary?.unread, revision]);

  const latest = history?.messages.at(-1)?.id;
  useLayoutEffect(() => {
    const box = log.current;
    if (!box) return;
    if (anchor.current !== null) {
      box.scrollTop = box.scrollHeight - anchor.current;
      anchor.current = null;
    } else if (nearBottom.current) {
      box.scrollTop = box.scrollHeight;
    }
  }, [latest, older]);

  async function loadOlder() {
    const before = older[0]?.id ?? history?.messages[0]?.id;
    if (!threadId || !before) return;
    setLoadingOlder(true);
    setActionError('');
    try {
      const page = await getHistory(threadId, new AbortController().signal, before);
      if (log.current) anchor.current = log.current.scrollHeight - log.current.scrollTop;
      setOlder(previous => [...page.messages, ...previous]);
      setFirstPage(page.has_more);
    } catch {
      setActionError('Could not load earlier messages. Please retry.');
    } finally {
      setLoadingOlder(false);
    }
  }

  async function act(action: 'send' | 'accept' | 'decline' | 'block') {
    if (busy) return;
    setBusy(true);
    setActionError('');
    try {
      if (action === 'block') {
        if (!window.confirm('Block this member? This hides the conversation and prevents either of you from messaging the other until you unblock them.')) return;
        await setMemberBlocked(userId, true);
        back();
        return;
      }
      if (action === 'send') {
        if (!draft.trim()) return;
        const sent = await sendMessage(userId, draft.trim());
        nearBottom.current = true;
        setDraft('');
        setHistory(previous => ({
          thread: sent, messages: previous?.messages ?? [], has_more: previous?.has_more ?? false,
        }));
      } else if (threadId) {
        await respondToRequest(threadId, action);
        onDecision(action === 'accept');
      }
      refreshInbox();
      setRevision(previous => previous + 1);
    } catch (error) {
      const detail = isAxiosError(error) && error.response?.data?.detail;
      setActionError(typeof detail === 'string' ? detail : 'Could not complete that action. Please try again.');
      refreshInbox();
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="flex min-w-0 flex-1 flex-col">
      <div className="flex items-center gap-3 border-b border-slate-100 p-4 dark:border-slate-800">
        <button className="flex items-center rounded-lg p-1 hover:bg-slate-100 dark:hover:bg-slate-800 md:hidden" onClick={back} aria-label="Back to inbox">
          <span className="material-symbols-outlined">arrow_back</span>
        </button>
        {member && <><Avatar name={member.name} />
          <div className="min-w-0">
            <h2 className="truncate font-bold">{member.name}</h2>
            <span className={`flex items-center gap-1 text-xs ${muted}`}>
              <span className="material-symbols-outlined text-sm" aria-hidden="true">lock</span>Private conversation
            </span>
          </div>
          <button disabled={busy} className="ml-auto shrink-0 rounded-lg p-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950" onClick={() => act('block')}>Block</button>
        </>}
      </div>
      {loadError && <div role="status" className="px-4 text-rose-600">{loadError}
        <button className={secondary} onClick={() => setRevision(previous => previous + 1)}>Retry</button>
      </div>}
      <div ref={log} role="log" aria-label="Messages"
        onScroll={event => {
          const box = event.currentTarget;
          nearBottom.current = box.scrollHeight - box.scrollTop - box.clientHeight < 90;
        }}
        className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-slate-50/70 p-4 dark:bg-slate-950/30 md:px-7">
        {history?.has_more && firstPage && (
          <div className="text-center">
            <button className={secondary} onClick={loadOlder} disabled={loadingOlder}>{loadingOlder ? 'Loading…' : 'Load earlier messages'}</button>
          </div>
        )}
        {!loadError && (!member || (threadId && !history)) && <p className={`text-center ${muted}`}>Loading…</p>}
        {member && !thread && <div className="mx-auto flex max-w-xs flex-col items-center gap-3 pt-10 text-center">
          <Avatar name={member.name} />
          <h3 className="max-w-full break-words text-lg font-semibold">{member.name}</h3>
          <p className={muted}>If this member follows you, your message goes to their inbox. Otherwise, they?ll need to accept your request before you can send more.</p>
        </div>}
        {[...older, ...(history?.messages ?? [])].map(message => (
          <div key={message.id} className={`flex flex-col gap-1 ${message.mine ? 'items-end' : 'items-start'}`}>
            <p className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 leading-relaxed [overflow-wrap:anywhere] md:max-w-[72%] ${message.mine ? 'rounded-br-sm bg-indigo-600 text-white' : 'rounded-bl-sm border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800'}`}>
              {message.text}
            </p>
            <div className={`flex flex-wrap items-baseline gap-2 text-[11px] ${muted}`}>
              <time dateTime={message.created_at}>{timestamp(message.created_at)}</time>
              {!message.mine && threadId && <ReportMessage threadId={threadId} messageId={message.id} />}
            </div>
          </div>
        ))}
      </div>
      {actionError && <p role="alert" className="px-4 pt-2 text-rose-600 dark:text-rose-300">{actionError}</p>}
      {thread?.status === 'pending' ? (
        <div className="border-t border-slate-100 p-4 text-center dark:border-slate-800">
          {thread.incoming ? <>
            <p className={muted}>Accept this request to start replying.</p>
            <div className="mt-3 flex justify-center gap-3">
              <button disabled={busy} className={secondary} onClick={() => act('decline')}>Decline</button>
              <button disabled={busy} className={primary} onClick={() => act('accept')}>Accept request</button>
            </div>
          </> : <p className={muted}>Request sent. You can reply once they accept.</p>}
        </div>
      ) : thread?.status === 'declined' ? (
        <p className={`p-4 text-center ${muted}`}>Message request declined.</p>
      ) : member && (!thread || history) && (
        <form onSubmit={e => { e.preventDefault(); void act('send'); }} className="flex items-end gap-2 border-t border-slate-100 p-3 dark:border-slate-800 md:p-4">
          <textarea
            rows={2} maxLength={2000} aria-label="Write a message" disabled={busy}
            value={draft} onChange={e => setDraft(e.target.value)} placeholder="Write a message…"
            onKeyDown={e => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                if (!e.repeat) void act('send');
              }
            }}
            className="min-w-0 flex-1 resize-none rounded-xl border-slate-200 bg-slate-50 text-base focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-900 md:text-sm"
          />
          <button className={primary} aria-label="Send message" disabled={busy || !draft.trim()}>
            <span aria-hidden="true" className="material-symbols-outlined text-xl">send</span>
            <span className="hidden lg:inline">Send</span>
          </button>
        </form>
      )}
    </section>
  );
}
