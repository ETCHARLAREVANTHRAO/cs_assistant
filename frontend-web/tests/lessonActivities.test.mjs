import test from 'node:test';
import assert from 'node:assert/strict';
import { lessonActivities, lessonSections, relatedLessons } from '../src/services/lessonActivities.ts';
import { projects } from '../src/services/projectCatalog.ts';

test('lesson activities point to existing projects and workbench tools', () => {
  for (const course of ['ai-foundations', 'terminal-and-git', 'algorithms', 'discrete-mathematics', 'python-foundations', 'databases']) {
    const activity = lessonActivities(course + ':start');
    assert.ok(projects.some(project => project.id === activity.project));
    assert.ok(['paper', 'deploy', 'design', 'debug'].includes(activity.tool));
  }
  assert.equal(lessonActivities('algorithms:sort').subject, 'Algorithms');
});

test('the tutor sends the selected section without leaking other sections', () => {
  const sections = lessonSections({ markdown: '## Example\n\nThe example.\n\n## Try it\n\nPractice.' });
  assert.equal(sections.length, 2);
  assert.equal(sections[1].title, 'Try it');
  assert.doesNotMatch(sections[1].content, /example/);
});

test('related lessons exclude existing navigation, the active lesson and other courses', () => {
  const lessons = ['a','b','c','d','e','f'].map(id => ({ id }));
  const lesson = { id: 'c', prerequisite_lessons: [lessons[0]], previous_lesson: lessons[1], next_lesson: lessons[3] };
  const catalog = [{ modules: [{ lessons }] }, { modules: [{ lessons: [{ id: 'g' }] }] }];
  assert.deepEqual(relatedLessons(catalog, lesson).map(item => item.id), ['e', 'f']);
});
