import { useState } from 'react';
import { Link } from 'react-router-dom';
import { lessonUrl, type CourseSummary } from '../services/learningLibrary';

const paths = [
  ['Start from Zero', 'computing terminal-and-git python-foundations problem-solving-debugging discrete-mathematics data-structures databases networking web-mobile', 'Build a small app that saves a record, then test retrieval over HTTP.'],
  ['Core Computer Science', 'discrete-mathematics data-structures algorithms theory architecture operating-systems databases networking distributed', 'Design a networked store and trace a write from the socket to durable storage.'],
  ['Software Engineering', 'python-foundations programming web-mobile problem-solving-debugging software-engineering security distributed', 'Ship a documented API with tests, access checks and a rollback plan.'],
  ['AI and Machine Learning', 'python-foundations math-ai ai-foundations classical-ml deep-learning research', 'Train a model, compare with a baseline and classify its errors.'],
  ['Generative AI Engineering', 'math-ai ai-foundations classical-ml deep-learning generative-ai production-ml', 'Build a grounded assistant and test unsupported questions against a fixed evaluation set.'],
  ['Data and Search Engineering', 'databases data-search ai-foundations', 'Index a collection and measure relevance on held-out queries.'],
  ['Systems, Cloud, and Reliability', 'architecture operating-systems networking programming distributed', 'Operate a job service and demonstrate recovery after a duplicate delivery.'],
  ['GATE and Interview Preparation', 'discrete-mathematics data-structures algorithms theory architecture operating-systems databases networking', 'Attempt a timed paper, revisit missed concepts and explain the complexity of a project decision.'],
];

const diagnostic = [
  ['Which command shows your current directory?', ['pwd', 'cd ..', 'mkdir'], 0, 'terminal-and-git'],
  ['What does Python return for len([0, 0, 1])?', ['2', '3', '1'], 1, 'python-foundations'],
  ['Which structure removes the oldest item first?', ['Stack', 'Max heap', 'FIFO queue'], 2, 'data-structures'],
] as const;

export default function CoursePaths({ courses, progress }: { courses: CourseSummary[]; progress: Record<string, string> }) {
  const [selected, setSelected] = useState(() => {
    const saved = Number(sessionStorage.getItem('learning-path'));
    return paths[saved] ? saved : 0;
  });
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [, sequence, goal] = paths[selected];
  const byId = new Map(courses.map(course => [course.id, course]));
  const recommendation = byId.get(diagnostic.find(([, , correct, id]) => answers[id] !== correct)?.[3] ?? 'algorithms');
  return <div className="mt-4 rounded-xl border border-border p-4 text-sm text-text-primary">
    <label className="font-semibold">Learning path
      <select className="mt-2 block w-full rounded-lg border-border bg-surface" value={selected}
        onChange={event => {
          setSelected(Number(event.target.value));
          sessionStorage.setItem('learning-path', event.target.value);
        }}>
        {paths.map(([title], index) => <option key={title} value={index}>{title}</option>)}
      </select>
    </label>
    <ol className="my-3 list-decimal space-y-2 pl-5">
      {sequence.split(' ').map(id => {
        const course = byId.get(id);
        if (!course) return null;
        const lessons = course.modules.flatMap(module => module.lessons);
        const unread = lessons.filter(item => !['revised', 'mastered'].includes(progress[item.id]));
        const next = unread.find(item => progress[item.id] === 'learning') ?? unread[0] ?? lessons[0];
        return <li key={id}>
          <Link className="font-medium text-primary hover:underline" to={lessonUrl(next.id)}>{course.title}</Link>
          <span className="ml-2 text-xs text-text-muted">{lessons.length - unread.length}/{lessons.length} read</span>
        </li>;
      })}
    </ol>
    <p>{goal}</p>
    {selected === 7 && <div className="mt-2 space-y-2">
      <div className="flex flex-wrap gap-3 text-primary">
        <Link className="hover:underline" to="/pyq">Previous papers and timed practice</Link>
        <Link className="hover:underline" to="/revision">Revision</Link>
        <Link className="hover:underline" to="/interview">Mock interview</Link>
      </div>
      <details>
        <summary className="cursor-pointer font-semibold">Interview exercise · Background job queue</summary>
        <p>A worker writes a result and stops before acknowledging the job. Walk through the retry. How would you prevent a second charge, and what would you log to demonstrate it?</p>
        <Link className="text-primary hover:underline" to="/projects/job-queue">Review the queue project</Link>
      </details>
    </div>}
    <details className="mt-3 border-t border-border pt-3">
      <summary className="cursor-pointer font-semibold">Find a starting point in three questions</summary>
      {diagnostic.map(([question, choices, , id]) => <fieldset key={id} className="mt-3">
        <legend>{question}</legend>
        {choices.map((choice, index) => <label className="mr-4 inline-flex items-center gap-2 py-2" key={choice}>
          <input type="radio" name={id} checked={answers[id] === index}
            onChange={() => setAnswers({ ...answers, [id]: index })} />{choice}
        </label>)}
      </fieldset>)}
      {Object.keys(answers).length === diagnostic.length && recommendation && <p role="status">
        Suggested course · <Link className="text-primary hover:underline" to={lessonUrl(recommendation.modules[0].lessons[0].id)}>{recommendation.title}</Link>
      </p>}
    </details>
  </div>;
}
