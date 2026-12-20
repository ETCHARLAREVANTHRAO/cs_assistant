import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { isAxiosError } from 'axios';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import Layout from '../components/Layout';
import { aiTutor, learningGetProgress, learningUpdateProgress, type LearningProgressItem } from '../services/api';
import { getLearningLesson, lessonUrl, listLearningCourses, type LessonDetail } from '../services/learningLibrary';
import { lessonActivities, lessonSections, relatedLessons } from '../services/lessonActivities';
import { projects } from '../services/projectCatalog';
import { projectStorageKey, readProgress, completeCount } from '../services/projectProgress';
import { useAuth } from '../context/AuthContext';

const panel = 'rounded-2xl border border-border bg-surface p-5 sm:p-7';
const link = 'font-semibold text-primary hover:underline';
const heading = 'text-lg font-semibold text-text-primary';
const copy = 'text-sm leading-relaxed text-text-muted';
const button = 'inline-flex rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50';

function Markdown({ children }: { children: string }) {
  return (
    <div className="space-y-4 text-sm leading-relaxed text-text-primary [&_a]:text-primary [&_a]:underline [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:font-semibold [&_li]:my-1 [&_ol]:list-decimal [&_ol]:pl-6 [&_pre]:overflow-auto [&_pre]:rounded-lg [&_pre]:bg-background [&_pre]:p-4 [&_table]:w-full [&_td]:border [&_td]:border-border [&_td]:p-2 [&_th]:border [&_th]:border-border [&_th]:p-2 [&_ul]:list-disc [&_ul]:pl-6">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{children}</ReactMarkdown>
    </div>
  );
}

function useLessonProgress() {
  const [records, setRecords] = useState<Record<string, LearningProgressItem> | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    learningGetProgress().then((items) => {
      if (active) setRecords(Object.fromEntries(items.map(item => [item.topic_key, item])));
    }).catch(() => {
      if (active) setError('Could not load your saved progress.');
    });
    return () => { active = false; };
  }, [loadAttempt]);

  async function save(id: string, update: { status?: string; bookmarked?: boolean }) {
    setSaving(true);
    setError('');
    try {
      const item = await learningUpdateProgress(id, update);
      setRecords(previous => ({ ...previous, [id]: item }));
    } catch {
      setError('Could not save your progress. Try again.');
    } finally {
      setSaving(false);
    }
  }

  return { records, error, save, saving, retry: () => { setError(''); setLoadAttempt(loadAttempt + 1); } };
}

type Progress = ReturnType<typeof useLessonProgress>;

function LessonProgress({ id, progress }: { id: string; progress: Progress }) {
  const { records, saving, error, retry } = progress;
  const status = records ? records[id]?.status ?? 'not-started' : null;
  const bookmarked = records?.[id]?.bookmarked ?? false;
  const save = (update: Parameters<Progress['save']>[1]) => progress.save(id, update);
  return (
    <div className="space-y-2">
      {status !== null && (
        <div className="flex flex-wrap gap-2">
          {status === 'not-started' && <button type="button" className={button} disabled={saving} onClick={() => { void save({ status: 'learning' }); }}>Save reading progress</button>}
          {status === 'learning' && <button type="button" className={button} disabled={saving} onClick={() => void save({ status: 'revised' })}>Finish reading</button>}
          {status === 'revised' && <button type="button" className={link} disabled={saving} onClick={() => void save({ status: 'learning' })}>Read again</button>}
          <button type="button" className="rounded-lg border border-border px-3 py-2 text-sm font-semibold text-text-primary hover:border-primary disabled:opacity-50" disabled={saving} aria-pressed={bookmarked} onClick={() => { void save({ bookmarked: !bookmarked }); }}>
            {bookmarked ? 'Bookmarked' : 'Bookmark lesson'}
          </button>
        </div>
      )}
      {saving && <p className={copy} role="status">Saving…</p>}
      {!error && status === null && <p className={copy} role="status">Loading your progress…</p>}
      {status && status !== 'not-started' && <p className={copy} role="status">{status === 'learning' ? 'Reading progress saved.' : 'Reading complete'}</p>}
      {error && (
        <p className={copy} role="alert">
          {error} {status === null && <button type="button" className={link} onClick={retry}>Try again</button>}
        </p>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={panel}>
      <h2 className={`${heading} mb-3`}>{title}</h2>
      {children}
    </section>
  );
}

function LessonTutor({ lesson }: { lesson: LessonDetail }) {
  const sections = lessonSections(lesson);
  const [index, setIndex] = useState(0);
  const [question, setQuestion] = useState('');
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const section = sections[index];
  if (!section) return null;
  async function ask() {
    setBusy(true);
    setReply('');
    try {
      const { answer } = await aiTutor({
        level: lesson.level,
        topic: question.trim(),
        section: `${lesson.title} / ${section.title}`,
        excerpt: section.content,
      });
      setReply(answer);
    } catch {
      setReply('The tutor is unavailable. You can still use the worked example, practice hint and solution.');
    } finally {
      setBusy(false);
    }
  }
  const field = 'w-full rounded-lg border border-border bg-background p-3 text-sm text-text-primary';
  return (
    <details className={panel}>
      <summary className={`${link} cursor-pointer`}>Ask the AI tutor about this lesson</summary>
      <form className="mt-4 space-y-3" onSubmit={event => { event.preventDefault(); void ask(); }}>
        <select aria-label="Lesson section" className={field} disabled={busy} value={index} onChange={event => { setIndex(Number(event.target.value)); setReply(''); }}>
          {sections.map((item, i) => <option key={i} value={i}>{item.title}</option>)}
        </select>
        <textarea className={field} aria-label="Question for the tutor" disabled={busy} maxLength={800} value={question} onChange={event => setQuestion(event.target.value)} placeholder="Which step needs another example?" />
        <button className={button} disabled={busy || !question.trim()}>{busy ? 'Asking…' : 'Ask tutor'}</button>
      </form>
      {reply && <div className="mt-4 overflow-auto" role="status">
        <p className={copy}>Lesson section · {section.title}</p>
        <ReactMarkdown skipHtml disallowedElements={['img']} remarkPlugins={[remarkGfm]}>{reply}</ReactMarkdown>
      </div>}
    </details>
  );
}

function PracticeLinks({ lesson, progress }: { lesson: LessonDetail; progress: Progress }) {
  const { currentUser } = useAuth();
  const [studio] = useState(() => readProgress(projectStorageKey(currentUser?.uid)));
  const [related, setRelated] = useState<ReturnType<typeof relatedLessons>>([]);
  useEffect(() => {
    const controller = new AbortController();
    listLearningCourses(controller.signal).then(courses => setRelated(relatedLessons(courses, lesson))).catch(() => {});
    return () => controller.abort();
  }, [lesson]);
  const activity = lessonActivities(lesson.id);
  const project = projects.find(item => item.id === activity.project);
  const labKey = `lab:${activity.tool}:${activity.tool === 'design' ? activity.project : 'main'}`;
  const done = progress.records?.[labKey]?.status === 'mastered';
  return (
    <Section title="Apply what you learned">
      <ul className={`${copy} space-y-3`}>
        <li>
          <Link className={link} to={`/technology-workbench?tool=${activity.tool}`}>{activity.lab}</Link>
          {progress.records && <label className="mt-1 flex items-center gap-2">
            <input type="checkbox" disabled={progress.saving} checked={done} onChange={() => void progress.save(labKey, { status: done ? 'not-started' : 'mastered' })} />
            Lab completed
          </label>}
        </li>
        {project && <li>
          <Link className={link} to={`/projects/${project.id}`}>Project Studio · {project.title}</Link>
          <p>{completeCount(project, studio)} of {project.milestones.length} milestones complete on this device</p>
        </li>}
        <li><Link className={link} to="/github-analyzer">Explore a public repository in GitHub Analyzer</Link></li>
        {activity.subject && <li><Link className={link} to={`/quiz?subject=${encodeURIComponent(activity.subject)}`}>GATE practice · {activity.subject}</Link></li>}
      </ul>
      {related.length > 0 && <nav className="mt-5 text-sm" aria-label="Related lessons">
        <h3 className="font-semibold text-text-primary">Related lessons</h3>
        {related.map(item => <Link key={item.id} className={`${link} mt-2 block`} to={lessonUrl(item.id)}>{item.title}</Link>)}
      </nav>}
    </Section>
  );
}

function LessonBody({ lesson }: { lesson: LessonDetail }) {
  const progress = useLessonProgress();
  const checkpointKey = `checkpoint:${lesson.id}`;
  const passed = progress.records?.[checkpointKey]?.status === 'mastered';
  const title = useRef<HTMLHeadingElement>(null);
  const [answer, setAnswer] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const correct = answer === lesson.checkpoint.correct_index;
  useEffect(() => { title.current?.focus(); }, []);
  return (
    <>
      <header className={panel}>
        <p className={copy}>{lesson.course_title} · {lesson.module_title}</p>
        <h1 ref={title} tabIndex={-1} className="mt-1 text-2xl font-bold tracking-tight text-text-primary sm:text-3xl">{lesson.title}</h1>
        <p className={`${copy} mt-2`}>{lesson.description}</p>
        <p className="mt-2 text-xs font-semibold text-primary">{lesson.level} · {lesson.minutes} min</p>
        {lesson.prerequisite_lessons.length > 0 && (
          <div className="mt-4">
            <h2 className="text-sm font-semibold text-text-primary">Prerequisites</h2>
            <ul className="mt-1 text-sm">
              {lesson.prerequisite_lessons.map((item) => <li key={item.id}><Link className={link} to={lessonUrl(item.id)}>{item.title}</Link></li>)}
            </ul>
          </div>
        )}
        <h2 className="mt-4 text-sm font-semibold text-text-primary">What you’ll learn</h2>
        <ul className={`${copy} mt-1 list-disc space-y-1 pl-5`}>{lesson.outcomes.map((outcome) => <li key={outcome}>{outcome}</li>)}</ul>
      </header>
      <article className={`${panel} overflow-x-auto`} aria-label="Lesson material"><Markdown>{lesson.markdown}</Markdown></article>
      <LessonTutor lesson={lesson} />
      <Section title="Practice">
        <Markdown>{lesson.practice.task}</Markdown>
        <label className="mt-4 block text-sm font-semibold text-text-primary" htmlFor="lesson-draft">Your working</label>
        <textarea id="lesson-draft" rows={3} placeholder="Write your command or explain your reasoning." className="mt-1 w-full rounded-lg border border-border bg-background p-3 text-sm text-text-primary focus:outline-primary" />
        {lesson.practice.hint && (
          <details className="mt-3"><summary className={`${link} cursor-pointer text-sm`}>Show hint</summary><div className="mt-2"><Markdown>{lesson.practice.hint}</Markdown></div></details>
        )}
        <details className="mt-3"><summary className={`${link} cursor-pointer text-sm`}>Reveal solution</summary><div className="mt-2"><Markdown>{lesson.practice.solution}</Markdown></div></details>
      </Section>
      <Section title="Checkpoint">
        <fieldset className="space-y-2">
          <legend className="mb-2 text-sm font-semibold text-text-primary">{lesson.checkpoint.question}</legend>
          {lesson.checkpoint.choices.map((choice, index) => (
            <label key={choice} className="flex gap-2 rounded-lg border border-border p-3 text-sm text-text-primary">
              <input type="radio" name="lesson-checkpoint" className="accent-primary" checked={answer === index} onChange={() => { setAnswer(index); setChecked(false); }} />
              {choice}
            </label>
          ))}
        </fieldset>
        <button type="button" className={`${button} mt-3`} disabled={answer === null} onClick={() => {
          setChecked(true);
          if (correct && !passed && progress.records && !progress.saving) void progress.save(checkpointKey, { status: 'mastered' });
        }}>Check answer</button>
        {passed && <p className={copy}>Checkpoint passed</p>}
        {checked && correct && !passed && progress.records && !progress.saving && <button className={link} onClick={() => void progress.save(checkpointKey, { status: 'mastered' })}>Save checkpoint</button>}
        {checked && <p className={`${copy} mt-3`} role="status"><strong>{correct ? 'Correct.' : 'Try again.'}</strong> {correct ? lesson.checkpoint.explanation : 'Review the worked example and choose another answer.'}</p>}
      </Section>
      <PracticeLinks lesson={lesson} progress={progress} />
      {lesson.references.length > 0 && (
        <Section title="Further reading">
          <ul className="space-y-2 text-sm">
            {lesson.references.map((item) => <li key={item.url}>{item.url.startsWith('/') ? <Link to={item.url} className={link}>{item.title}</Link> : <a href={item.url} className={link} target="_blank" rel="noreferrer">{item.title}</a>}</li>)}
          </ul>
        </Section>
      )}
      <section className={`${panel} flex flex-wrap items-center justify-between gap-4`} aria-label="Continue learning">
        <LessonProgress id={lesson.id} progress={progress} />
        <nav aria-label="Lesson sequence" className="flex flex-wrap items-center gap-3">
          {lesson.previous_lesson && <Link to={lessonUrl(lesson.previous_lesson.id)} className={`${link} text-sm`}>← Previous lesson</Link>}
          {lesson.next_lesson && <Link to={lessonUrl(lesson.next_lesson.id)} className={button}>Next lesson · {lesson.next_lesson.title}</Link>}
        </nav>
      </section>
    </>
  );
}

function LessonReader({ id }: { id: string }) {
  const [lesson, setLesson] = useState<LessonDetail | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    getLearningLesson(id, controller.signal).then(setLesson).catch((error: unknown) => {
      if (controller.signal.aborted) return;
      setError(isAxiosError(error) && error.response?.status === 404 ? 'This lesson is not available.' : 'Could not load this lesson.');
    });
    return () => controller.abort();
  }, [id, attempt]);
  if (lesson) return <LessonBody lesson={lesson} />;
  if (error) return <p className={panel} role="alert">{error} <button type="button" className={link} onClick={() => { setError(''); setAttempt(attempt + 1); }}>Try again</button></p>;
  return <p className={panel} role="status">Loading lesson…</p>;
}

export default function LearningLesson() {
  const { namespace, lessonSlug } = useParams();
  const id = `${namespace}:${lessonSlug}`;
  return (
    <Layout activePage="learning" title="Learning Hub">
      <div className="mx-auto max-w-4xl space-y-4 px-4 py-6 sm:px-8">
        <Link to="/learning?view=syllabus" className={`${link} text-sm`}>← Course library</Link>
        <LessonReader key={id} id={id} />
      </div>
    </Layout>
  );
}
