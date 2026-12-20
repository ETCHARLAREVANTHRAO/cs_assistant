// node --experimental-strip-types --test tests/neuralTraining.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { activations, createTrainer, datasets, forward } from '../src/knowledgeHub/neuralTraining.ts'

test('the default run learns a nonlinear boundary and keeps initial snapshots unchanged', () => {
  const model = createTrainer('Spiral', 'ReLU')
  const before = model.snapshot()
  for (let i = 0; i < 300; i++) model.step(0.03)
  const after = model.snapshot()
  assert.equal(after.epoch, 300)
  assert.ok(after.metrics.loss < before.metrics.loss / 2)
  assert.ok(after.metrics.accuracy >= 0.9)
  assert.deepEqual(before, createTrainer('Spiral', 'ReLU').snapshot())
  assert.notDeepEqual(before.weights, after.weights)
})

test('validation data never enters the gradient', () => {
  const model = createTrainer('XOR', 'Tanh')
  const other = createTrainer('XOR', 'Tanh')
  other.validation.forEach(p => { p.label = 1 - p.label })
  model.step(0.03)
  other.step(0.03)
  assert.deepEqual(model.snapshot().weights, other.snapshot().weights)
})

test('all lab configurations produce finite metrics and valid class probabilities', () => {
  for (const dataset of datasets) {
    for (const fn of activations) {
      const model = createTrainer(dataset, fn)
      assert.equal(model.train.length, 160)
      assert.equal(model.validation.length, 40)
      for (let i = 0; i < 20; i++) model.step(0.1)
      const { weights, metrics } = model.snapshot()
      assert.ok(Object.values(metrics).every(Number.isFinite))
      const p = forward(weights, [0, 0], fn).at(-1)[0]
      assert.ok(p >= 0 && p <= 1)
    }
  }
})
