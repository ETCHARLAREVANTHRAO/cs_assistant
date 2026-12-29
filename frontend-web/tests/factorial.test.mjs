import test from 'node:test';
import assert from 'node:assert/strict';
import { factorialDisplay } from '../src/utils/factorial.ts';

test('factorial keeps the full result across the old cutoff', () => {
  assert.equal(factorialDisplay('0'), '1');
  assert.equal(factorialDisplay('1'), '1');
  assert.equal(factorialDisplay('4.0'), '24');
  assert.equal(factorialDisplay('20'), '2432902008176640000');
  assert.equal(factorialDisplay('21'), '51090942171709440000');
  assert.equal(factorialDisplay('22'), '1124000727777607680000');
  assert.equal(factorialDisplay('170').length, 307);
});

test('factorial rejects fractions, negative numbers, malformed entries and overflow', () => {
  for (const input of ['-1', '3.5', '2.2.1', '171', '1e100', 'Infinity', 'Error']) {
    assert.equal(factorialDisplay(input), 'Error', input);
  }
});
