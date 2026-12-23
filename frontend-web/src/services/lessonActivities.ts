import type { CourseSummary, LessonDetail } from './learningLibrary';

const subjects: Record<string, string> = {
  'discrete-mathematics': 'Computer Science and Information Technology',
  'data-structures': 'Programming and Data Structures',
  algorithms: 'Algorithms',
  programming: 'Programming and Data Structures',
  theory: 'Theory of Computation',
  networking: 'Computer Networks',
  databases: 'Databases',
  architecture: 'Computer Organization and Architecture',
  'programming-c': 'Programming and Data Structures',
  'operating-systems': 'Operating Systems',
  'computer-networks': 'Computer Networks',
  'theory-of-computation': 'Theory of Computation',
  'digital-logic': 'Digital Logic',
};

export function lessonActivities(id: string) {
  const [course] = id.split(':');
  const subject = subjects[course];
  if (/ai-|-ai|-ml|machine-learning|deep-learning|research|generative|math-for/.test(course)) {
    return { subject, project: 'paper-prototype', tool: 'paper', lab: 'Turn a paper into a prototype' };
  }
  if (/deploy|cloud|reliability|terminal/.test(course)) {
    return { subject, project: 'deploy-status', tool: 'deploy', lab: 'Practice a release and rollback' };
  }
  if (/discrete|operating|network|distributed|architect/.test(course)) {
    return { subject, project: 'job-queue', tool: 'design', lab: 'Test a queue under load' };
  }
  if (/database|storage|sql/.test(course)) {
    return { subject, project: 'mini-database', tool: 'design', lab: 'Simulate two buyers reserving one ticket' };
  }
  const project = /algorithms|data-structures|search/.test(course) ? 'personal-search' : 'lost-and-found';
  return { subject, project, tool: 'debug', lab: 'Diagnose a skipped list item' };
}

export function relatedLessons(courses: CourseSummary[], lesson: LessonDetail) {
  const excluded = new Set([lesson.id, lesson.previous_lesson?.id, lesson.next_lesson?.id,
    ...lesson.prerequisite_lessons.map(item => item.id)]);
  const course = courses.find(item => item.modules.some(module => module.lessons.some(row => row.id === lesson.id)));
  if (!course) return [];
  const lessons = course.modules.flatMap(module => module.lessons);
  const index = lessons.findIndex(row => row.id === lesson.id);
  return lessons.map((row, i) => ({ ...row, distance: Math.abs(index - i) }))
    .filter(row => !excluded.has(row.id)).sort((a, b) => a.distance - b.distance).slice(0, 3);
}

export function lessonSections(lesson: LessonDetail) {
  return lesson.markdown.split(/^(?=##\s)/m).map(part => part.trim()).filter(Boolean).map(part => {
    const title = part.match(/^##\s+(.+)/)?.[1] ?? lesson.title;
    return { title, content: part.slice(0, 6000) };
  });
}
