// node --experimental-strip-types --test tests/usageReport.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { usageCsv, usageForRange } from '../src/services/usageReport.ts';

const day = (date, chat, documents, quizzes, mocks) =>
  ({ date, chat, documents, quizzes, mocks, doubts: 1, pyq: 2, tools: 3 });
const report = {
  today: '2026-01-06',
  monthly: { used: 1000, limit: 100000 },
  days: [
    day('2025-12-07', 100, 1, 1, 1),
    day('2025-12-08', 50, 2, 0, 0),
    day('2026-01-04', 30, 1, 1, 0),
    day('2026-01-05', 20, 0, 1, 2),
    day('2026-01-06', 10, 1, 1, 0),
  ],
};

test('Last 30 Days is inclusive and supports year boundaries', () => {
  const result = usageForRange(report, 'Last 30 Days');
  assert.equal(result.from, '2025-12-08');
  assert.equal(result.tokens, 134);
  assert.equal(result.totals.documents, 4);
  assert.equal(result.totals.quizzes, 3);
  assert.equal(result.totals.mocks, 2);
});

test('This Week uses Monday UTC and the CSV contains the selected daily totals only', () => {
  const result = usageForRange(report, 'This Week');
  assert.equal(result.from, '2026-01-05');
  assert.equal(result.tokens, 42);
  assert.equal(result.totals.chat, 30);
  assert.deepEqual(usageCsv(result.days).trim().split('\r\n').slice(1), [
    '2026-01-05,26,20,1,2,3,0,1,2',
    '2026-01-06,16,10,1,2,3,1,1,0',
  ]);
});

test('All Time includes all available history without inventing daily totals for legacy quotas', () => {
  const result = usageForRange(report, 'All Time');
  assert.equal(result.tokens, 240);
  assert.equal(result.totals.documents, 5);
  const empty = usageForRange({ ...report, days: [] }, 'All Time');
  assert.equal(empty.tokens, 0);
  assert.equal(usageCsv(empty.days).trim().split('\r\n').length, 1);
});
