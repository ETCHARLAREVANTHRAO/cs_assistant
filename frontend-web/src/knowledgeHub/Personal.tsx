import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { base, Icon, label, lesson, Meter, Pending, Suggestions, useHub, type Progress } from './shared';
import type { Saved } from './Activities';
import './activities.css';

type Card = { id: string; front: string; back: string; slug: string; due: string };
function Revision() {
  const cards = useHub<Card[]>('/revision/today');
  const [reveal, setReveal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  async function rate(card: Card, rating: number) {
    setBusy(true);
    try {
      const { data } = await api.post<Card>(base + '/revision/reviews', {
        card_id: card.id,
        rating,
        event_id: crypto.randomUUID(),
      });
      setStatus('Next review on ' + new Date(data.due).toLocaleDateString());
      setReveal(false);
      cards.retry();
      window.dispatchEvent(new Event('hub-progress'));
    } catch {
      setStatus('Review could not be recorded. Please try again.');
    } finally {
      setBusy(false);
    }
  }
  const card = cards.data?.[0];
  return (
    <section className="kh-card kh-stack">
      <div className="kh-between">
        <h3 className="kh-title">Daily review</h3>
        {cards.data && <span className="kh-mono">{cards.data.length} due</span>}
      </div>
      {!cards.data ? (
        <Pending {...cards} />
      ) : card ? (
        <>
          <Link className="kh-link" to={lesson(card.slug)}>
            {label(card.slug)}
          </Link>
          <strong>{card.front}</strong>
          {!reveal ? (
            <button className="kh-btn" onClick={() => setReveal(true)}>
              Show answer
            </button>
          ) : (
            <>
              <p className="kha-block">{card.back}</p>
              <div className="kha-row">
                {['Again', 'Hard', 'Good', 'Easy'].map((v, i) => (
                  <button
                    className="kh-btn secondary"
                    disabled={busy}
                    key={v}
                    onClick={() => rate(card, [1, 3, 4, 5][i])}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </>
          )}
        </>
      ) : (
        <p className="kh-desc">
          Nothing due. Create a flashcard in a lesson’s Notes tab or review missed checkpoints here.
        </p>
      )}
      {status && <p role="status">{status}</p>}
    </section>
  );
}
const sections = {
  bookmarks: 'Bookmarks',
  notes: 'Notes',
  'coding/files': 'Code snapshots',
  'me/goals': 'Goals',
};
function Library() {
  const [group, setGroup] = useState<keyof typeof sections>('bookmarks');
  const list = useHub<Saved[]>('/' + group);
  const [query, setQuery] = useState('');
  const [goal, setGoal] = useState('');
  const [error, setError] = useState('');
  const rows = list.data?.filter((r) => (r.title + ' ' + r.body).toLowerCase().includes(query.toLowerCase()));
  async function change(item?: Saved, remove = false) {
    try {
      const path = base + '/' + group;
      if (!item) {
        await api.post(path, { title: goal });
        setGoal('');
      } else if (remove) await api.delete(path + '/' + item.id);
      else await api.patch(path + '/' + item.id, { favorite: !item.favorite });
      setError('');
      list.retry();
    } catch {
      setError('Could not save changes.');
    }
  }
  return (
    <section className="kh-card kh-stack">
      <h3 className="kh-title">Personal library</h3>
      <div className="kha-row">
        {Object.entries(sections).map(([k, v]) => (
          <button
            key={k}
            className={'kh-btn ' + (group === k ? '' : 'secondary')}
            onClick={() => {
              setGroup(k as keyof typeof sections);
              setQuery('');
            }}
          >
            {v}
          </button>
        ))}
      </div>
      {group === 'me/goals' && (
        <div className="kha-row">
          <input
            className="kh-input"
            aria-label="New goal"
            placeholder="What do you want to learn?"
            value={goal}
            maxLength={250}
            onChange={(e) => setGoal(e.target.value)}
          />
          <button className="kh-btn" disabled={!goal.trim()} onClick={() => change()}>
            Add goal
          </button>
        </div>
      )}
      <input
        className="kh-input"
        aria-label="Search saved items"
        placeholder={'Search ' + sections[group].toLowerCase()}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {error && <p role="alert">{error}</p>}
      {!rows ? (
        <Pending {...list} />
      ) : !rows.length ? (
        <p className="kh-desc">No matching {sections[group].toLowerCase()}.</p>
      ) : (
        rows.map((item) => (
          <div className="kha-block" key={item.id}>
            <div className="kh-between">
              {item.slug ? (
                <Link
                  className="kh-link"
                  to={lesson(item.slug, group === 'notes' ? 'notes' : group === 'coding/files' ? 'code' : '')}
                >
                  {item.title}
                </Link>
              ) : (
                <strong>{item.title}</strong>
              )}
              <div className="kha-row">
                <button
                  className="kh-link"
                  aria-label="Toggle favorite"
                  aria-pressed={item.favorite}
                  onClick={() => change(item)}
                >
                  <Icon name={item.favorite ? 'star' : 'star_border'} />
                </button>
                <button
                  className="kh-link"
                  aria-label={'Delete ' + item.title}
                  onClick={() => change(item, true)}
                >
                  <Icon name="delete" />
                </button>
              </div>
            </div>
            {item.body && <p>{item.body}</p>}
          </div>
        ))
      )}
    </section>
  );
}

export default function Personal() {
  const progress = useHub<Progress[]>('/me/progress');
  const analytics = useHub<{ completed: number; mastered: number; accuracy: number; streak: number }>(
    '/me/analytics',
  );
  return (
    <div className="kha kh-stack">
      <h1>My Learning</h1>
      {analytics.data ? (
        <div className="kha-stats">
          {Object.entries({
            Completed: analytics.data.completed,
            Mastered: analytics.data.mastered,
            Accuracy: analytics.data.accuracy + '%',
            Streak: analytics.data.streak + ' days',
          }).map(([k, v]) => (
            <div key={k} className="kh-card">
              <div className="kh-mono">{k}</div>
              <strong>{v}</strong>
            </div>
          ))}
        </div>
      ) : (
        <Pending {...analytics} />
      )}
      <div className="kh-grid">
        <Revision />
        <Library />
      </div>
      <Suggestions />
      <h3 className="kh-title">Continue learning</h3>
      {!progress.data ? (
        <Pending {...progress} />
      ) : !progress.data.length ? (
        <Link className="kh-link" to={lesson('binary-search')}>
          Try Binary Search
        </Link>
      ) : (
        <div className="kh-grid">
          {progress.data.map((p) => (
            <Link key={p.slug} to={lesson(p.slug)} className="kh-card kh-stack">
              <div className="kh-between">
                <strong>{p.title}</strong>
                <span className="kh-mono">{p.status.replaceAll('_', ' ')}</span>
              </div>
              <Meter title="Mastery" value={p.mastery} />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
