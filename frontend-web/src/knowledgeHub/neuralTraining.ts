// Small binary classifier. Each neuron stores its bias as the last input weight.
export const datasets = ['Spiral', 'XOR', 'Circle', 'Gaussian'] as const
export const activations = ['ReLU', 'Tanh', 'Sigmoid', 'Linear'] as const
export type Dataset = typeof datasets[number]
export type Activation = typeof activations[number]
export type Point = { input: number[]; label: number }
export type Weights = number[][][]
export type Metrics = { loss: number; validationLoss: number; accuracy: number }
export const sizes = [2, 4, 3, 1]
export const maxEpochs = 1200

function randomSequence(seed: number) {
  return () => {
    seed = Math.imul(1664525, seed) + 1013904223 >>> 0
    return seed / 2 ** 32
  }
}

export function sampleData(dataset: Dataset) {
  const random = randomSequence(21)
  const normal = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random())
  const train: Point[] = []
  const validation: Point[] = []
  for (let i = 0; i < 200; i++) {
    const label = i % 2
    const sign = label ? 1 : -1
    let input: number[]
    if (dataset === 'Spiral') {
      const r = 0.08 + 0.84 * random()
      const t = r * 5 + normal() * 0.06
      input = [sign * r * Math.cos(t), sign * r * Math.sin(t)]
    } else if (dataset === 'Circle') {
      const t = random() * 2 * Math.PI
      const r = (label ? 0.55 : 0) + 0.38 * Math.sqrt(random())
      input = [r * Math.cos(t), r * Math.sin(t)]
    } else if (dataset === 'XOR') {
      const side = random() > 0.5 ? 1 : -1
      input = [side * (0.05 + random() * 0.88), -side * sign * (0.05 + random() * 0.88)]
    } else {
      const coordinate = () => Math.max(-0.97, Math.min(0.97, 0.32 * sign + normal() * 0.25))
      input = [coordinate(), coordinate()]
    }
    const group = i < 160 ? train : validation
    group.push({ input, label })
  }
  return { train, validation }
}

function weightsWith(value: (inputs: number) => number): Weights {
  return sizes.slice(1).map((n, i) =>
    Array.from({ length: n }, () => Array.from({ length: sizes[i] + 1 }, () => value(sizes[i]))))
}

function sigmoid(x: number) { return 1 / (1 + Math.exp(-x)) }

function activate(x: number, fn: Activation) {
  switch (fn) {
    case 'ReLU': return Math.max(0, x)
    case 'Sigmoid': return sigmoid(x)
    case 'Tanh': return Math.tanh(x)
    case 'Linear': return x
  }
}

function derivative(output: number, fn: Activation) {
  switch (fn) {
    case 'ReLU': return output > 0 ? 1 : 0
    case 'Sigmoid': return output * (1 - output)
    case 'Tanh': return 1 - output * output
    case 'Linear': return 1
  }
}

export function forward(weights: Weights, input: number[], fn: Activation) {
  const states = [input]
  for (const [i, layer] of weights.entries()) {
    const values = states[i]
    states.push(layer.map(row => {
      const z = values.reduce((sum, x, j) => sum + x * row[j], row[values.length])
      return i === weights.length - 1 ? sigmoid(z) : activate(z, fn)
    }))
  }
  return states
}

function score(weights: Weights, points: Point[], fn: Activation) {
  let loss = 0, correct = 0
  for (const { input, label } of points) {
    const p = forward(weights, input, fn).at(-1)![0]
    loss -= Math.log(Math.max(1e-15, label ? p : 1 - p))
    if (Number(p >= 0.5) === label) correct++
  }
  return { loss: loss / points.length, accuracy: correct / points.length }
}

export function createTrainer(dataset: Dataset, fn: Activation, seed = 42) {
  const { train, validation } = sampleData(dataset)
  const random = randomSequence(seed)
  const weights = weightsWith(n => (random() - 0.5) * Math.sqrt(6 / n))
  const first = weightsWith(() => 0)
  const second = weightsWith(() => 0)
  let epoch = 0

  function step(rate: number) {
    if (epoch >= maxEpochs) return
    const gradient = weightsWith(() => 0)
    for (const { input, label } of train) {
      const states = forward(weights, input, fn)
      // Sigmoid output with binary cross-entropy gives dL/dz = p − y.
      let delta = [states.at(-1)![0] - label]
      for (let i = weights.length - 1; i >= 0; i--) {
        const x = states[i]
        for (const [j, row] of gradient[i].entries()) {
          for (let k = 0; k < x.length; k++) row[k] += delta[j] * x[k]
          row[x.length] += delta[j]
        }
        if (i > 0) {
          delta = x.map((v, k) => derivative(v, fn) *
            weights[i].reduce((sum, row, j) => sum + row[k] * delta[j], 0))
        }
      }
    }
    // One full-batch Adam update. Validation points never enter the gradient.
    epoch++
    weights.forEach((layer, i) => layer.forEach((row, j) => row.forEach((w, k) => {
      const g = gradient[i][j][k] / train.length
      const m = first[i][j][k] = 0.9 * first[i][j][k] + 0.1 * g
      const v = second[i][j][k] = 0.999 * second[i][j][k] + 0.001 * g * g
      const mean = m / (1 - 0.9 ** epoch)
      const variance = v / (1 - 0.999 ** epoch)
      row[k] = w - rate * mean / (Math.sqrt(variance) + 1e-8)
    })))
  }

  function snapshot() {
    const { loss: validationLoss, accuracy } = score(weights, validation, fn)
    const metrics: Metrics = { loss: score(weights, train, fn).loss, validationLoss, accuracy }
    return { epoch, weights: weights.map(layer => layer.map(row => row.slice())), metrics }
  }

  return { train, validation, fn, step, snapshot }
}
