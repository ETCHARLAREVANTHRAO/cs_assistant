// node --experimental-strip-types --test tests/chatSource.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { openChatSource } from '../src/pages/chat/sourceNavigation.ts';

for (const [mode, destination] of [['local', '/documents'], ['server', '/pyq']]) {
  test(`${mode} opens ${destination} and keeps the source and draft on the chat entry`, () => {
    const calls = [];
    openChatSource(mode, 'student', 'Explain trees', (...args) => calls.push(args));
    assert.deepEqual(calls, [
      ['/chat', { replace: true, state: { chatSource: { userId: 'student', mode, draft: 'Explain trees' } } }],
      [destination],
    ]);
  });
}

test('Best Answer stays in chat', () => {
  openChatSource('hybrid', 'student', '', () => assert.fail('unexpected navigation'));
});
