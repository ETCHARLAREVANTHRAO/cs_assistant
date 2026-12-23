import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import CoursePaths from './CoursePaths';
import { lessonUrl, listLearningCourses, type CourseSummary } from '../services/learningLibrary';

export default function LearningLibrary({ query, savedOnly, progress, bookmarks }: {
  query: string;
  savedOnly: boolean;
  progress: Record<string, string>;
  bookmarks: Record<string, boolean>;
}) {
  const [courses, setCourses] = useState<CourseSummary[] | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const search = query.trim();

  useEffect(() => {
    const controller = new AbortController();
    setError(false);
    setCourses(null);
    const timer = setTimeout(() => {
      listLearningCourses(controller.signal, search).then(setCourses).catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    }, search ? 250 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [attempt, search]);

  const visibleCourses = courses?.map((course) => ({
    ...course,
    modules: course.modules.map((module) => ({
      ...module,
      lessons: module.lessons.filter((lesson) => !savedOnly || bookmarks[lesson.id]),
    })).filter((module) => module.lessons.length > 0),
  })).filter((course) => course.modules.length > 0);
  const lessonsById = new Map(courses?.flatMap((course) => course.modules.flatMap((module) =>
    module.lessons.map((lesson) => [lesson.id, lesson] as const),
  )));
  const resumeId = Object.keys(progress).find((id) => progress[id] === 'learning' && lessonsById.has(id));
  const resume = resumeId ? lessonsById.get(resumeId) : undefined;

  return (
    <section aria-labelledby="course-library" className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
      <h2 id="course-library" className="text-xl font-semibold text-text-primary">Course library</h2>
      {error && (
        <p role="alert" className="mt-2 text-sm text-text-muted">
          The course library could not load. <button type="button" className="font-semibold text-primary hover:underline" onClick={() => { setError(false); setAttempt(attempt + 1); }}>Try again</button>
        </p>
      )}
      {!error && !courses && <p className="mt-2 text-sm text-text-muted" role="status">Loading published lessons…</p>}
      {courses?.length === 0 && <p role="status" className="mt-2 text-sm text-text-muted">{search ? 'No course lessons match your search.' : 'Published lessons will appear here.'}</p>}
      {!search && !savedOnly && courses && courses.length > 0 && <CoursePaths courses={courses} progress={progress} />}
      {courses && courses.length > 0 && visibleCourses?.length === 0 && <p className="mt-2 text-sm text-text-muted">No course lessons match these filters.</p>}
      {!search && !savedOnly && resume && <Link className="mt-3 inline-flex text-sm font-semibold text-primary hover:underline" to={lessonUrl(resume.id)}>Resume · {resume.title}</Link>}
      {visibleCourses?.map((course) => (
        <details key={course.id} open={!!search || savedOnly} className="mt-4 border-t border-border pt-4">
          <summary className="cursor-pointer text-lg font-semibold text-text-primary">{course.title}</summary>
          <p className="text-xs font-semibold text-primary">{course.domain}</p>
          <p className="mt-1 text-sm text-text-muted">{course.description}</p>
          {course.modules.map((module) => (
            <div key={module.id} className="mt-4">
              <h4 className="text-sm font-semibold text-text-primary">{module.title}</h4>
              <ol className="mt-2 space-y-2">
                {module.lessons.map((lesson) => (
                  <li key={lesson.id}>
                    <Link to={lessonUrl(lesson.id)} className="block rounded-lg border border-border p-3 hover:border-primary">
                      <span className="block text-sm font-medium text-primary">{lesson.title}</span>
                      <span className="mt-1 block text-xs text-text-muted">{lesson.description} · {lesson.minutes} min</span>
                      {bookmarks[lesson.id] && <span className="mt-1 block text-xs font-medium text-text-muted">Bookmarked</span>}
                    </Link>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </details>
      ))}
    </section>
  );
}
