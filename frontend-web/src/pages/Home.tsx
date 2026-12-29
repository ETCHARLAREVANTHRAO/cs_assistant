import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { isAxiosError } from 'axios';
import { Link, useSearchParams } from 'react-router-dom';
import Layout from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import {
  deleteComment, deletePost, editComment, editPost, followThread, reportPost, reportComment,
  fetchFeed, followMember, publishPost, reactToPost, replyToPost, voteInPoll,
  type Feed, type FeedComment, type FeedPost, type PostInput,
} from '../services/feed';
import './home.css';

const categories = {
  paper: ['Paper', 'description'],
  repo: ['Repo', 'code'],
  news: ['News', 'newspaper'],
  discussion: ['Discussion', 'forum'],
  doubt: ['Question', 'help'],
  faculty: ['Faculty review', 'school'],
};
const pollOptions = ['Machine Learning', 'Web Development', 'Systems', 'Robotics'];
const topics = [...pollOptions, 'Data Science', 'Algorithms', 'Computer Vision', 'Computer Science'];
const filters = ['For you', 'Following', 'Papers', 'Repos', 'News', 'Discussions'];
const views = ['My feed', 'Saved', 'My discussions'];
const primary = 'inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50';
const field = 'w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus:ring-indigo-500 focus:border-indigo-500';
const panel = 'rounded-2xl border border-border bg-surface shadow-soft';
const accent = 'text-indigo-700 dark:text-indigo-300';

function Icon({ name }: { name: string }) {
  return <span className="material-symbols-outlined text-[19px] leading-none" aria-hidden="true">{name}</span>;
}

function PostAuthor({ member }: { member: Pick<FeedComment, 'author_id' | 'author' | 'created_at' | 'edited_at'> }) {
  const { currentUser } = useAuth();
  const name = member.author || 'Community member';
  const date = new Date(member.created_at);
  const isMe = member.author_id === currentUser?.uid;
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-700 text-sm font-bold text-white">
        {member.author_id ? name.charAt(0).toUpperCase() : <Icon name="auto_awesome" />}
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-2 text-sm font-bold">
          <span className="truncate">{isMe ? 'You' : name}</span>
          {member.author_id && !isMe && (
            <Link title="Message privately" aria-label={`Message ${name}`} className={accent} to={`/messages?user=${encodeURIComponent(member.author_id)}`}>
              <Icon name="mail" />
            </Link>
          )}
        </div>
        <time className="block text-xs text-text-muted" title={date.toLocaleString()}>
          {date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
          {member.edited_at && ' (edited)'}
        </time>
      </div>
    </div>
  );
}

function PaperArt() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const context = ref.current?.getContext('2d');
    if (!context) return;
    context.globalCompositeOperation = 'lighter';
    for (let row = 0; row < 85; row++) {
      const v = row / 85;
      context.fillStyle = `rgba(173, ${80 + v * 96}, 255, ${0.35 + 0.55 * Math.cos(v * 6) ** 4})`;
      for (let col = 0; col < 300; col++) {
        const u = col / 300;
        const x = u * 720 + 60 * Math.sin(6 * v + u * 5);
        const y = 174 + 86 * Math.sin(7 * u + v * 3.7) + 48 * Math.cos(11 * u - v * 4) + 160 * (v - 0.5);
        context.fillRect(x, y, 1.7, 1.7);
      }
    }
  }, []);
  return <canvas ref={ref} width="720" height="344" aria-hidden="true" />;
}

function Source({ post, featured }: { post: FeedPost; featured: boolean }) {
  if (!post.url || !/^https?:\/\//i.test(post.url)) return null;
  const paper = post.category === 'paper' && featured;
  const source = URL.canParse(post.url) ? new URL(post.url) : null;
  if (!source) return <h3 className="text-lg font-semibold">{post.title}</h3>;
  const label = post.category === 'repo' ? 'GitHub' : source.hostname;
  return (
    <a className={`feed-source ${paper ? 'feed-paper' : 'bg-background border border-border'}`} target="_blank" rel="noopener noreferrer" href={post.url}>
      {paper && <PaperArt />}
      <span className="text-[11px] font-bold uppercase tracking-widest opacity-80">{label}</span>
      <h3 className="line-clamp-4 text-balance text-lg font-bold tracking-tight">{post.title}</h3>
      <span className="absolute right-3 top-3"><Icon name="arrow_outward" /></span>
    </a>
  );
}

function StudyAction({ post }: { post: FeedPost }) {
  const repo = post.category === 'repo' && post.url;
  const prompt = `Help me understand "${post.title}". ${post.content.slice(0, 500)}\n${post.url}`;
  return (
    <Link className={`inline-flex items-center gap-1 font-semibold ${accent}`} to={repo
      ? `/github-analyzer?repo=${encodeURIComponent(post.url)}`
      : `/chat?prompt=${encodeURIComponent(prompt)}`}>
      <Icon name={repo ? 'code' : 'auto_awesome'} />{repo ? 'Analyze repo' : 'Ask AI'}
    </Link>
  );
}

function Poll({ feed, disabled, onVote }: { feed: Feed; disabled: boolean; onVote: (index: number) => void }) {
  const total = feed.poll.reduce((a, b) => a + b, 0);
  return (
    <section className={`${panel} p-5`}>
      <h3 className="flex items-center gap-2 font-bold"><Icon name="bar_chart" />Community poll</h3>
      <p className="my-3 text-sm font-medium">What should we discuss live next?</p>
      {pollOptions.map((option, index) => {
        const percent = total ? Math.round(100 * feed.poll[index] / total) : 0;
        const selected = feed.vote === index;
        return (
          <button key={option} disabled={disabled} aria-pressed={selected} onClick={() => onVote(index)}
            className={`relative isolate mb-2 flex w-full items-center gap-2 overflow-hidden rounded-xl border p-2.5 text-left text-xs font-medium hover:border-indigo-400 ${selected ? 'border-indigo-500' : 'border-border'}`}>
            {feed.vote !== null && <span className="absolute inset-y-0 left-0 -z-10 bg-indigo-500/10" style={{ width: `${percent}%` }} />}
            <Icon name={selected ? 'radio_button_checked' : 'radio_button_unchecked'} />
            {option}
            {feed.vote !== null && <strong className="ml-auto">{percent}%</strong>}
          </button>
        );
      })}
      <div className="mt-1 text-xs text-text-muted">{total} {total === 1 ? 'vote' : 'votes'}</div>
    </section>
  );
}

function Repos({ posts, open, explore }: { posts: FeedPost[]; open: (id: string) => void; explore: () => void }) {
  const repos = posts.filter(post => post.category === 'repo')
    .sort((a, b) => (b.stars || 0) - (a.stars || 0) || b.likes - a.likes).slice(0, 3);
  if (!repos.length) return null;
  return (
    <section className={`${panel} p-5`}>
      <h3 className="flex items-center gap-2 font-bold"><Icon name="trending_up" />Popular repos</h3>
      {repos.map(post => (
        <button key={post.id} onClick={() => open(post.id)} className="flex w-full items-center gap-3 border-b border-border py-4 text-left hover:text-indigo-500">
          <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-indigo-500/10 ${accent}`}><Icon name="terminal" /></span>
          <span className="min-w-0">
            <strong className="block truncate text-sm">{post.title}</strong>
            <span className="mt-1 flex items-center gap-1 text-xs text-text-muted">
              {post.language || post.topic}
              {post.stars != null && <><Icon name="star" />{post.stars.toLocaleString()}</>}
            </span>
          </span>
        </button>
      ))}
      <button onClick={explore} className={`mt-4 flex items-center gap-2 text-sm font-semibold ${accent}`}>Explore repositories <Icon name="arrow_forward" /></button>
    </section>
  );
}

function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  return (
    <dialog ref={dialog} aria-label={title} onCancel={close} className={`${panel} m-auto w-[min(94vw,580px)] p-5 text-text-primary backdrop:bg-slate-950/50 sm:p-6`}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold">{title}</h2>
        <button className="grid h-9 w-9 place-items-center rounded-xl hover:bg-background" aria-label="Close" onClick={close}><Icon name="close" /></button>
      </div>
      {children}
    </dialog>
  );
}

function Composer({ busy, publish, topic, post }: {
  busy: boolean;
  publish: (post: PostInput) => void;
  topic: string;
  post?: FeedPost;
}) {
  const [category, setCategory] = useState<PostInput['category']>(post?.category || 'discussion');
  const resource = ['paper', 'repo', 'news'].includes(category);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const read = (name: string) => String(form.get(name) || '').trim();
    const title = read('title'), content = read('content');
    const body = event.currentTarget.querySelector('textarea')!;
    body.setCustomValidity(content ? '' : 'Add some text to this post.');
    if (!body.reportValidity()) return;
    if (title && content) publish({ title, content, category, url: read('url'), topic: read('topic') });
  }
  return (
    <form onSubmit={submit} className="grid gap-3">
      <div className="grid grid-cols-2 gap-3">
        <select aria-label="Post type" className={field} value={category} onChange={e => setCategory(e.target.value as PostInput['category'])}>
          {Object.entries(categories).map(([value, [label]]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <select aria-label="Topic" className={field} name="topic" defaultValue={topic || 'Computer Science'}>
          {Array.from(new Set([...topics, topic].filter(Boolean))).map(name => <option key={name}>{name}</option>)}
        </select>
      </div>
      <input required maxLength={180} pattern=".*\S.*" className={field} name="title" defaultValue={post?.title} aria-label="Title" placeholder={resource ? 'Source title' : 'Title'} />
      {resource && <input required maxLength={500} className={field} name="url" defaultValue={post?.url} type="url" pattern="https?://.+" aria-label="Source link" placeholder={category === 'repo' ? 'https://github.com/owner/repository' : 'https://…'} />}
      <textarea required rows={5} maxLength={5000} className={field} name="content" onChange={e => e.currentTarget.setCustomValidity('')} defaultValue={post?.content} aria-label="Post content" placeholder="Share your thoughts or ask a question…" />
      <button className={primary} disabled={busy}>{post ? 'Save changes' : 'Publish post'}</button>
    </form>
  );
}

type PostAction =
  | { kind: 'Edit post' | 'Delete post' | 'Report post'; post: FeedPost }
  | { kind: 'Edit comment' | 'Delete comment' | 'Report comment'; post: FeedPost; comment: FeedComment & { id: string } };

function PostTools({ post, open, busy }: { post: FeedPost; open: (action: PostAction) => void; busy: boolean }) {
  const { currentUser } = useAuth();
  if (post.author_id && post.author_id === currentUser?.uid) {
    return (
      <>
        <button aria-label="Edit post" title="Edit post" disabled={busy} onClick={() => open({ kind: 'Edit post', post })}><Icon name="edit" /></button>
        <button aria-label="Delete post" title="Delete post" disabled={busy} onClick={() => open({ kind: 'Delete post', post })}><Icon name="delete" /></button>
      </>
    );
  }
  return (
    <button disabled={busy || post.reported} title={post.reported ? 'Reported' : 'Report post'} aria-label={post.reported ? 'Reported' : 'Report post'}
      onClick={() => open({ kind: 'Report post', post })}><Icon name="flag" />{post.reported && 'Reported'}</button>
  );
}

function PostActionForm({ action, busy, submit, cancel }: {
  action: PostAction;
  busy: boolean;
  submit: (save: () => Promise<Feed>) => void;
  cancel: () => void;
}) {
  const { post, kind } = action;
  const [content, setContent] = useState(action.kind === 'Edit comment' ? action.comment.content : '');
  if (kind === 'Edit post') {
    return <Composer busy={busy} topic={post.topic} post={post} publish={input => submit(() => editPost(post.id, input))} />;
  }
  const report = kind === 'Report post' || kind === 'Report comment';
  const deleting = kind === 'Delete comment' || kind === 'Delete post';
  function confirm(event: FormEvent) {
    event.preventDefault();
    switch (action.kind) {
      case 'Delete post': return submit(() => deletePost(post.id));
      case 'Delete comment': return submit(() => deleteComment(post.id, action.comment.id));
      case 'Report comment': return submit(() => reportComment(post.id, action.comment.id, content.trim()));
      case 'Report post': return submit(() => reportPost(post.id, content.trim()));
      case 'Edit comment': return submit(() => editComment(post.id, action.comment.id, content.trim()));
    }
  }
  return (
    <form onSubmit={confirm} className="grid gap-4 [overflow-wrap:anywhere]">
      {deleting ? (
        <p className="text-sm">Permanently delete {kind === 'Delete post' ? 'this post and its replies' : 'this comment'}?</p>
      ) : (
        <label className="grid gap-2 text-sm font-semibold">
          {report ? 'Why are you reporting this?' : 'Your comment'}
          <textarea required rows={4} maxLength={report ? 500 : 2000} value={content} className={field}
            onChange={e => setContent(e.target.value)} />
        </label>
      )}
      <div className="flex justify-end gap-4 text-sm">
        <button type="button" onClick={cancel} disabled={busy}>Cancel</button>
        <button className={deleting ? 'rounded-xl bg-rose-700 px-4 py-2.5 font-semibold text-white' : primary}
          disabled={busy || (!deleting && !content.trim())}>{deleting ? kind : report ? 'Send report' : 'Save changes'}</button>
      </div>
    </form>
  );
}

function Thread({ post, busy, reply, open, follow }: {
  post: FeedPost;
  busy: boolean;
  reply: (content: string) => Promise<boolean>;
  open: (action: PostAction) => void;
  follow: () => void;
}) {
  const { currentUser } = useAuth();
  const [message, setMessage] = useState('');
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (message.trim() && await reply(message.trim())) setMessage('');
  }
  return (
    <div className="[overflow-wrap:anywhere]">
      <div className="feed-actions mb-4 flex flex-wrap items-center gap-3 text-xs text-text-muted">
        <PostAuthor member={post} />
        <button aria-pressed={post.following_thread} className="ml-auto" disabled={busy} onClick={follow}>
          <Icon name={post.following_thread ? 'notifications_active' : 'notifications_none'} />
          {post.following_thread ? 'Unfollow discussion' : 'Follow discussion'}
        </button>
        <PostTools post={post} open={open} busy={busy} />
      </div>
      <h3 className="font-bold">{post.title}</h3>
      <p className="my-2 whitespace-pre-wrap text-sm">{post.content}</p>
      <div className="flex flex-wrap items-center gap-3 text-xs">
        {post.url && <Source post={post} featured={false} />}
        <StudyAction post={post} />
      </div>
      {post.comments.map((comment, index) => (
        <div key={comment.id || index} className="mt-4 border-t border-border pt-4">
          <div className="feed-actions flex items-center gap-3 text-xs">
            <PostAuthor member={comment} />
            {comment.id && comment.author_id === currentUser?.uid && (
              <>
                <button className="ml-auto" aria-label="Edit comment" title="Edit comment" disabled={busy}
                  onClick={() => open({ kind: 'Edit comment', post, comment: { ...comment, id: comment.id! } })}><Icon name="edit" /></button>
                <button aria-label="Delete comment" title="Delete comment" disabled={busy}
                  onClick={() => open({ kind: 'Delete comment', post, comment: { ...comment, id: comment.id! } })}><Icon name="delete" /></button>
              </>
            )}
            {comment.id && comment.author_id !== currentUser?.uid && (
              <button className="ml-auto" disabled={busy || comment.reported}
                aria-label={comment.reported ? 'Reported' : 'Report comment'} title={comment.reported ? 'Reported' : 'Report comment'}
                onClick={() => open({ kind: 'Report comment', post, comment: { ...comment, id: comment.id! } })}>
                <Icon name="flag" />{comment.reported && 'Reported'}
              </button>
            )}
          </div>
          <p className="ml-12 mt-1 whitespace-pre-wrap text-sm">{comment.content}</p>
        </div>
      ))}
      <form className="mt-4 grid justify-items-end gap-2" onSubmit={submit}>
        <textarea className={field} rows={3} aria-label="Reply" required maxLength={2000} disabled={busy} value={message} onChange={e => setMessage(e.target.value)}
          placeholder={post.comments.length ? 'Join the discussion…' : 'Start the discussion…'} />
        <button className={primary} disabled={busy || !message.trim()}><Icon name="send" />Reply</button>
      </form>
    </div>
  );
}

function matches(post: FeedPost, filter: string, following: string[]) {
  switch (filter) {
    case 'Following': return following.includes(post.author_id);
    case 'Papers': return post.category === 'paper';
    case 'Repos': return post.category === 'repo';
    case 'News': return post.category === 'news';
    case 'Discussions': return ['discussion', 'doubt', 'faculty'].includes(post.category);
    default: return true;
  }
}

export default function Home() {
  const { currentUser } = useAuth();
  const [params, setParams] = useSearchParams();
  const [feed, setFeed] = useState<Feed>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [compose, setCompose] = useState(false);
  const [action, setAction] = useState<PostAction>();
  const [view, setView] = useState(views[0]);
  const [filter, setFilter] = useState(filters[0]);
  const [topic, setTopic] = useState('');
  const [search, setSearch] = useState('');
  const [refresh, setRefresh] = useState(0);
  const postId = params.get('post') || undefined;
  const [loadedPost, setLoadedPost] = useState<string>();
  const request = useRef(0);

  useEffect(() => {
    const version = ++request.current;
    const controller = new AbortController();
    fetchFeed(postId, controller.signal).then(result => {
      if (controller.signal.aborted || version !== request.current) return;
      setFeed(result);
      setLoadedPost(postId);
      setError('');
    }).catch(() => {
      if (!controller.signal.aborted && version === request.current) setError('Could not load your feed.');
    });
    return () => controller.abort();
  }, [refresh, postId]);

  async function change(save: () => Promise<Feed>) {
    if (busy) return false;
    const version = ++request.current;
    setBusy(true);
    setError('');
    try {
      const result = await save();
      if (request.current !== version) return false;
      setFeed(result);
      return true;
    } catch (err) {
      if (request.current !== version) return false;
      const detail = isAxiosError(err) && err.response?.data?.detail;
      setError(typeof detail === 'string' ? detail : 'Could not save this change. Please try again.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  function reset(nextView = views[0], nextFilter = filters[0], nextTopic = '') {
    setView(nextView);
    setFilter(nextFilter);
    setTopic(nextTopic);
    setSearch('');
  }

  function openThread(id: string) {
    setError('');
    setParams({ post: id });
  }

  function openAction(next: PostAction) {
    setError('');
    setAction(next);
  }

  function cancelAction() {
    setError('');
    setAction(undefined);
  }

  function close() {
    setError('');
    setCompose(false);
    if (params.has('post')) setParams({}, { replace: true });
  }

  const selected = feed?.posts.find(p => p.id === postId);
  const filtered = feed?.posts.filter(post => {
    if (post.archived && view === views[0]) return false;
    if (view === 'Saved' && !post.saved) return false;
    if (view === 'My discussions' && !post.following_thread && post.author_id !== currentUser?.uid &&
        !post.comments.some(comment => comment.author_id === currentUser?.uid)) return false;
    if (topic && post.topic !== topic) return false;
    if (!matches(post, filter, feed.following)) return false;
    const query = search.toLowerCase().trim();
    return !query || [post.title, post.topic, post.author, post.content, post.url].some(value => value?.toLowerCase().includes(query));
  }) || [];
  const allTopics = Array.from(new Set([...topics, ...feed?.posts.map(post => post.topic).filter(Boolean) || []]));
  const dialogOpen = compose || params.has('post');
  const errorMessage = error && <div className="mb-3 flex items-center gap-3 rounded-xl bg-rose-500/10 p-3 text-sm text-rose-700 dark:text-rose-300" role="alert">
    {error}
    {(!feed || (postId && !selected)) && <button className="font-bold" onClick={() => { setError(''); setRefresh(x => x + 1); }}>Retry</button>}
  </div>;

  return (
    <Layout activePage="home" title="Home">
      <div className="home-feed mx-auto max-w-[1310px] px-3 pb-12 pt-4 text-text-primary sm:px-6 sm:pt-7">
        <nav aria-label="Feed sections" className="feed-menu">
          {views.map((name, index) => (
            <button key={name} aria-pressed={view === name && !topic} onClick={() => reset(name)}>
              <Icon name={['layers', 'bookmark', 'forum'][index]} />{name}
            </button>
          ))}
          <h3 className="mb-2 mt-4 border-t border-border px-3 pt-5 text-xs font-bold uppercase tracking-widest text-text-muted">Topics</h3>
          {allTopics.map(name => (
            <button key={name} aria-pressed={topic === name} onClick={() => reset(views[0], filters[0], topic === name ? '' : name)}>
              <Icon name="tag" />{name}
            </button>
          ))}
        </nav>
        <section className="min-w-0">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-xl font-bold tracking-tight sm:text-[27px]">{topic || (view === views[0] ? 'Research feed' : view)}</h2>
            <button disabled={!feed || busy} className={primary} onClick={() => { setError(''); setCompose(true); }}>
              <Icon name="add" />Create post
            </button>
          </div>
          <label className="relative block">
            <span className="absolute left-3 top-2.5 text-text-muted"><Icon name="search" /></span>
            <input type="search" aria-label="Search feed" value={search} onChange={e => setSearch(e.target.value)}
              className={`${field} bg-surface pl-10`} placeholder="Search papers, repos, news and people" />
          </label>
          <div className="feed-tabs mb-4 flex gap-5 overflow-auto border-b border-border sm:gap-6">
            {filters.map(name => <button key={name} aria-pressed={filter === name} onClick={() => setFilter(name)}>{name}</button>)}
          </div>
          {!dialogOpen && !action && errorMessage}
          {!feed && !error && <div role="status" className="p-8 text-center text-sm text-text-muted">Loading your feed…</div>}
          {feed && !filtered.length && (
            <div className={`${panel} p-8 text-center`}>
              <p className="mb-3 text-sm text-text-muted">{filter === 'Following' && !feed.following.length
                ? 'Follow a member from their post to see their updates here.'
                : 'No posts match this view.'}</p>
              <button className={`text-sm font-semibold ${accent}`} onClick={() => reset()}>Browse all posts</button>
            </div>
          )}
          {filtered.map((post, index) => {
            const [label, symbol] = categories[post.category] || categories.discussion;
            const following = feed!.following.includes(post.author_id);
            return (
              <article key={post.id} className={`${panel} mb-5 p-4 [overflow-wrap:anywhere] sm:p-5`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <PostAuthor member={post} />
                  <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
                    {post.author_id && post.author_id !== currentUser?.uid && (
                      <button className={`text-xs font-semibold ${accent}`} disabled={busy} aria-pressed={following}
                        onClick={() => change(() => followMember(post.author_id, !following))}>
                        {following ? 'Following' : '+ Follow'}
                      </button>
                    )}
                    <span className={`feed-badge ${post.category}`}><Icon name={symbol} />{label}</span>
                  </div>
                </div>
                {!post.url && <button className="mt-4 text-left text-lg font-bold" onClick={() => openThread(post.id)}>{post.title}</button>}
                <p className={`my-3 whitespace-pre-wrap text-[15px] leading-relaxed ${post.category === 'paper' ? 'line-clamp-4' : ''}`}>{post.content}</p>
                <Source post={post} featured={index === 0} />
                <div className="mb-3 flex flex-wrap justify-between gap-2 text-xs">
                  {post.topic && <button onClick={() => reset(views[0], filters[0], post.topic)} className={`font-semibold ${accent}`}>#{post.topic.replaceAll(' ', '')}</button>}
                  <StudyAction post={post} />
                </div>
                <div className="feed-actions flex flex-wrap items-center gap-4 border-t border-border pt-3 text-sm text-text-muted">
                  <button disabled={busy} aria-pressed={post.liked} aria-label={`Like (${post.likes})`} onClick={() => change(() => reactToPost(post.id, 'like', !post.liked))}>
                    <Icon name="favorite" />{post.likes}
                  </button>
                  <button onClick={() => openThread(post.id)} aria-label={`Discuss (${post.comments.length})`}>
                    <Icon name="chat_bubble" />{post.comments.length}
                  </button>
                  <span className="ml-auto flex items-center gap-1">
                    <PostTools post={post} open={openAction} busy={busy} />
                  </span>
                  <button aria-pressed={post.saved} disabled={busy} onClick={() => change(() => reactToPost(post.id, 'save', !post.saved))}>
                    <Icon name="bookmark" />{post.saved ? 'Saved' : 'Save'}
                  </button>
                </div>
              </article>
            );
          })}
        </section>
        {feed && (
          <aside className="grid min-w-0 gap-5">
            <Repos posts={feed.posts.filter(post => !post.archived)} open={openThread} explore={() => reset(views[0], 'Repos')} />
            <Poll feed={feed} disabled={busy} onVote={index => change(() => voteInPoll(index))} />
            <Link to="/community" className={`${panel} flex items-center gap-2 p-4 text-sm font-bold hover:border-indigo-400`}>
              <Icon name="groups" />Engineers Community <Icon name="arrow_forward" />
            </Link>
          </aside>
        )}
      </div>
      {dialogOpen && (
        <Modal title={compose ? 'Create a post' : 'Discussion'} close={close}>
          {!action && errorMessage}
          {compose ? (
            <Composer topic={topic} busy={busy} publish={async post => {
              if (await change(() => publishPost(post))) {
                close();
                reset();
              }
            }} />
          ) : selected ? (
            <Thread key={selected.id} post={selected} busy={busy} open={openAction}
              follow={() => change(() => followThread(selected.id, !selected.following_thread))}
              reply={message => change(() => replyToPost(selected.id, message))} />
          ) : <p>{feed && loadedPost === postId ? 'This post is unavailable.' : 'Loading post…'}</p>}
        </Modal>
      )}
      {action && (
        <Modal title={action.kind} close={cancelAction}>
          {errorMessage}
          <PostActionForm action={action} busy={busy} cancel={cancelAction} submit={async save => {
            if (await change(save)) {
              cancelAction();
              if (action.kind === 'Delete post') close();
            }
          }} />
        </Modal>
      )}
    </Layout>
  );
}
