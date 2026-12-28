import { Link } from 'react-router-dom';
import {
  lesson,
  useHub,
  type Progress,
  type Subject,
} from '../../knowledgeHub/shared';

export function Welcome({ name }: { name: string }) {
  return (
    <div className="cs-welcome">
      <h1>
        Welcome back
        {name && (
          <>
            , <em>{name}</em>
          </>
        )}
      </h1>
      <p>What would you like to learn today?</p>
    </div>
  );
}

const paths = {
  concept: 'M9 18h6m-5 3h4M9 15c0-3-4-3-4-8a7 7 0 0 1 14 0c0 5-4 5-4 8z',
  quiz: 'M6 4h12a2 2 0 0 1 2 2v14H4V6a2 2 0 0 1 2-2M9 3h6v3H9zM8 13l3 3 5-6',
  cards: 'M7 6h14v14H7zM4 16 2 4l14-2M11 11h6m-6 4h4',
  plan: 'M3 5h18v16H3zM7 3v4m10-4v4M3 10h18m-13 5 3 3 5-5',
  cpu: 'M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
  tree: 'M9 2h6v6H9zM2 16h6v6H2zm14 0h6v6h-6zM12 8v4m-7 4v-4h14v4',
  db: 'M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0v12a8 3 0 0 0 16 0V6M4 12a8 3 0 0 0 16 0',
};
function Icon({ kind }: { kind: keyof typeof paths }) {
  return (
    <svg
      width="19"
      height="19"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d={paths[kind]} />
    </svg>
  );
}
export function QuickActions({ explain }: { explain: () => void }) {
  return (
    <div className="cs-shortcuts">
      <button onClick={explain}>
        <Icon kind="concept" />
        Explain a concept
      </button>
      <Link to="/pyq">
        <Icon kind="quiz" />
        Practice PYQs
      </Link>
      <Link to="/flashcards">
        <Icon kind="cards" />
        Flashcards
      </Link>
      <Link to="/revision-planner">
        <Icon kind="plan" />
        Study plan
      </Link>
    </div>
  );
}

function Geometry({ kind }: { kind: number }) {
  return (
    <svg
      className="cs-geometry"
      aria-hidden="true"
      viewBox="0 0 120 110"
      fill="none"
      stroke="currentColor"
      strokeWidth=".75"
    >
      {Array.from({ length: 21 }, (_, i) =>
        kind === 0 ? (
          <path
            key={i}
            transform={'translate(0 ' + i * 2.4 + ')'}
            d="M8 32 60 5 112 32 60 59Z"
            opacity={i % 5 === 0 ? 1 : 0.35}
          />
        ) : kind === 1 ? (
          <ellipse
            key={i}
            cx="60"
            cy="55"
            rx="48"
            ry="19"
            transform={'rotate(' + i * 8.5 + ' 60 55)'}
          />
        ) : (
          <ellipse
            key={i}
            cx="60"
            cy={22 + i * 3.2}
            rx="40"
            ry="15"
            opacity={i % 5 === 0 ? 1 : 0.45}
          />
        ),
      )}
      {kind === 2 && <path d="M20 22v64M100 22v64M40 35v64M80 35v64" />}
    </svg>
  );
}

export function LearningCards() {
  const history = useHub<Progress[]>('/me/progress');
  const catalog = useHub<Subject[]>('/subjects?limit=150');
  const recent = [...(history.data ?? [])].sort(
    (a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at),
  );
  const ids = [...new Set(recent.flatMap((p) => p.subjects))];
  const cards = ids
    .flatMap((slug) => {
      const subject = catalog.data?.find((s) => s.slug === slug);
      const records = recent.filter((p) => p.subjects.includes(slug));
      if (!subject?.concept_count || !records.length) return [];
      const percent = Math.min(
        100,
        Math.round(
          (100 * records.filter((p) => p.completed).length) /
            subject.concept_count,
        ),
      );
      return [{ subject, percent, topic: records[0] }];
    })
    .slice(0, 3);
  return (
    <section className="cs-learning">
      <div>
        <h2>Continue Learning</h2>
        <Link to="/learning">
          View All <span aria-hidden="true">→</span>
        </Link>
      </div>
      {history.error || catalog.error ? (
        <p role="status">
          Learning progress unavailable.{' '}
          <button
            onClick={() => {
              history.retry();
              catalog.retry();
            }}
          >
            Retry
          </button>
        </p>
      ) : !history.data || !catalog.data ? (
        <p role="status">Loading your progress…</p>
      ) : !cards.length ? (
        <p>
          Start a lesson in the <Link to="/learning">Learning Hub</Link> to pick
          up where you left off.
        </p>
      ) : (
        <div className="cs-cards">
          {cards.map(({ subject, percent, topic }, i) => {
            const kind = /database|dbms/i.test(subject.title)
              ? 2
              : /data structure/i.test(subject.title)
                ? 1
                : /operating system/i.test(subject.title)
                  ? 0
                  : i;
            return (
              <Link
                key={subject.slug}
                to={lesson(topic.slug)}
                className={'cs-subject cs-kind-' + kind}
              >
                <Geometry kind={kind} />
                <Icon kind={(['cpu', 'tree', 'db'] as const)[kind]} />
                <h3>{subject.title}</h3>
                <p>{topic.title}</p>
                <div>
                  <span>
                    <i style={{ width: percent + '%' }} />
                  </span>
                  {percent}%
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
