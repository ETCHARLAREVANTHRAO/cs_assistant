import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { base, Icon, lesson, Pending, Suggestions, useHub } from './shared';
import Experiment from './Experiment';
import Studio from './Studio';
import Challenge from './Challenge';
import './activities.css';

type Props = {
  slug: string;
  title?: string;
  mode: 'bookmark' | 'notes' | 'practice' | 'tutor' | 'visualize' | 'code' | 'lab';
};
export type Saved = {
  id: string;
  slug: string;
  title: string;
  body: string;
  favorite: boolean;
  tags: string[];
};

function Bookmark({ slug, title }: Props) {
  const items = useHub<Saved[]>('/bookmarks?slug=' + slug);
  const saved = items.data?.find((b) => b.title === title);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  async function toggle() {
    setBusy(true);
    setError(false);
    try {
      if (saved) await api.delete(base + '/bookmarks/' + saved.id);
      else await api.post(base + '/bookmarks', { slug, title });
      items.retry();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <button
      className="kh-btn secondary"
      aria-pressed={!!saved}
      disabled={busy || (!items.data && !items.error)}
      onClick={items.error ? items.retry : toggle}
    >
      <Icon name={saved ? 'bookmark_added' : 'bookmark_add'} />
      {items.error || error ? 'Retry save' : saved ? 'Saved' : 'Save'}
    </button>
  );
}

function Notes({ slug }: Props) {
  const list = useHub<Saved[]>('/notes?slug=' + slug);
  const [body, setBody] = useState('');
  const [editing, setEditing] = useState('');
  const [front, setFront] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  async function save(card = false, remove = '') {
    setBusy(true);
    try {
      if (remove) await api.delete(base + '/notes/' + remove);
      else if (card) await api.post(base + '/revision/flashcards', { slug, front, back: body });
      else if (editing) await api.patch(base + '/notes/' + editing, { body });
      else await api.post(base + '/notes', { slug, body });
      if (!remove || editing === remove) {
        setBody('');
        setFront('');
        setEditing('');
      }
      setStatus(remove ? 'Note deleted' : card ? 'Added to My Learning for review.' : 'Note saved');
      list.retry();
    } catch {
      setStatus('Unable to save changes. Please try again.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="kha kh-card kh-stack">
      <h3 className="kh-title">Private notes</h3>
      <textarea
        className="kh-input"
        rows={4}
        placeholder="Write a note or the answer to a flashcard"
        aria-label="Private note"
        value={body}
        maxLength={20000}
        onChange={(e) => setBody(e.target.value)}
      />
      <div className="kha-row">
        <button className="kh-btn" disabled={busy || !body.trim()} onClick={() => save()}>
          {editing ? 'Update note' : 'Save note'}
        </button>
        {editing && (
          <button
            className="kh-link"
            onClick={() => {
              setEditing('');
              setBody('');
            }}
          >
            Cancel
          </button>
        )}
      </div>
      <div className="kha-row">
        <input
          className="kh-input"
          value={front}
          onChange={(e) => setFront(e.target.value)}
          placeholder="Question for your flashcard"
          aria-label="Question"
        />
        <button
          className="kh-btn secondary"
          disabled={busy || !body.trim() || !front.trim()}
          onClick={() => save(true)}
        >
          Create flashcard
        </button>
      </div>
      <p role="status">{status}</p>
      {!list.data ? (
        <Pending {...list} />
      ) : (
        list.data.map((n) => (
          <div className="kha-block" key={n.id}>
            <p>{n.body}</p>
            <div className="kha-row">
              <button
                className="kh-link"
                onClick={() => {
                  setEditing(n.id);
                  setBody(n.body);
                }}
              >
                Edit
              </button>
              <button className="kh-link" disabled={busy} onClick={() => save(false, n.id)}>
                Delete
              </button>
            </div>
          </div>
        ))
      )}
    </section>
  );
}

type Question = { question: string; choices: string[] };
type Result = Question & { correct: boolean; correct_index: number; explanation: string };
function Practice({ slug }: Props) {
  const quiz = useHub<Question>('/assessments/' + slug);
  const [choice, setChoice] = useState(-1);
  const [result, setResult] = useState<Result>();
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  async function submit() {
    setBusy(true);
    setError(false);
    try {
      const { data } = await api.post(base + '/assessments/' + slug + '/start');
      if (
        JSON.stringify(data.choices) !== JSON.stringify(quiz.data?.choices) ||
        data.question !== quiz.data?.question
      ) {
        quiz.retry();
        setChoice(-1);
        setError(true);
        return;
      }
      const res = await api.post<Result>(base + '/assessment-attempts/' + data.id + '/submit', {
        index: choice,
      });
      setResult(res.data);
      window.dispatchEvent(new Event('hub-progress'));
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  if (!quiz.data) return <Pending {...quiz} />;
  return (
    <section className="kha kh-stack">
      <div className="kh-card kh-stack">
        <div className="kh-mono">Concept checkpoint · Single choice</div>
        <h3 className="kh-title">{quiz.data.question}</h3>
        {quiz.data.choices.map((answer, i) => (
          <button
            key={i}
            className="kha-choice"
            disabled={!!result || busy}
            aria-pressed={choice === i}
            onClick={() => setChoice(i)}
          >
            <b>{String.fromCharCode(65 + i)}</b>
            {answer}
            {result?.correct_index === i && <Icon name="check_circle" />}
          </button>
        ))}
        {error && <p role="alert">Could not submit. Check your answer and retry.</p>}
        {result ? (
          <div className="kha-block" role="status">
            <strong>
              {result.correct
                ? 'Correct. Checkpoint passed.'
                : 'Try again. A review card is waiting in My Learning.'}
            </strong>
            <p>{result.explanation}</p>
            <button
              className="kh-link"
              onClick={() => {
                setResult(undefined);
                setChoice(-1);
              }}
            >
              Retake checkpoint
            </button>
          </div>
        ) : (
          <button className="kh-btn" disabled={choice < 0 || busy} onClick={submit}>
            Submit answer
          </button>
        )}
      </div>
      {result && <Suggestions />}
      <Challenge slug={slug} />
    </section>
  );
}

type Turn = {
  id: string;
  question: string;
  response: string;
  citations: { title: string; slug: string; tab: string }[];
};
function Tutor({ slug, title }: Props) {
  const conversations = useHub<{ id: string }[]>('/ai/conversations?slug=' + slug);
  const [active, setActive] = useState('');
  const id = active || conversations.data?.[0]?.id;
  const history = useHub<Turn[]>(id ? '/ai/conversations/' + id : '');
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function ask() {
    setBusy(true);
    setError('');
    try {
      const current = id || (await api.post(base + '/ai/conversations', { slug })).data.id;
      setActive(current);
      await api.post(base + '/ai/conversations/' + current + '/messages', { question });
      setQuestion('');
      history.retry();
    } catch {
      setError('Tutor unavailable or daily limit reached. Your question is still here.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="kha kh-stack kh-card">
      <h3 className="kh-title">Study with your tutor</h3>
      <p className="kh-desc">
        Questions use published lessons about {title} and nearby concepts. With generation disabled, you’ll
        see matching passages.
      </p>
      {conversations.error && <Pending {...conversations} />}
      {id && !history.data && <Pending {...history} />}
      {history.data?.map((t) => (
        <div className="kha-block" key={t.id}>
          <strong>{t.question}</strong>
          <p>{t.response}</p>
          <div className="kha-row">
            {t.citations.map((c, i) => (
              <Link key={i} className="kh-link" to={lesson(c.slug, c.tab)}>
                [{i + 1}] {c.title}
              </Link>
            ))}
          </div>
        </div>
      ))}
      <textarea
        className="kh-input"
        placeholder="Ask a question about this lesson…"
        aria-label="Tutor question"
        rows={3}
        value={question}
        maxLength={1500}
        onChange={(e) => setQuestion(e.target.value)}
      />
      <div className="kha-row">
        <button className="kh-btn" disabled={busy || !conversations.data || !question.trim()} onClick={ask}>
          {busy ? 'Looking up passages…' : 'Ask tutor'}
        </button>
        {id && (
          <button
            disabled={busy}
            className="kh-link"
            onClick={async () => {
              try {
                await api.delete(base + '/ai/conversations/' + id);
                setActive('');
                conversations.retry();
              } catch {
                setError('Could not delete this conversation.');
              }
            }}
          >
            Delete conversation
          </button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}

export default function Activities(props: Props) {
  switch (props.mode) {
    case 'bookmark':
      return <Bookmark {...props} />;
    case 'practice':
      return <Practice {...props} />;
    case 'notes':
      return <Notes {...props} />;
    case 'tutor':
      return <Tutor {...props} />;
    case 'code':
      return <Studio slug={props.slug} />;
    default:
      return <Experiment slug={props.slug} lab={props.mode === 'lab'} />;
  }
}
