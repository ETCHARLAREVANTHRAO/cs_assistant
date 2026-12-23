import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../services/api'
import { base } from './shared'
import {
  activations, createTrainer, datasets, forward, maxEpochs, sizes,
  type Activation, type Dataset, type Metrics, type Point, type Weights,
} from './neuralTraining'
import './neuralLab.css'

type Trainer = ReturnType<typeof createTrainer>
type Frame = ReturnType<Trainer['snapshot']>

function Network({ weights, fn, probe }: { weights: Weights; fn: Activation; probe: Point }) {
  const states = forward(weights, probe.input, fn)
  const x = (layer: number) => 58 + layer * 156
  const y = (layer: number, node: number) => 205 + (node - (sizes[layer] - 1) / 2) * 80
  return <svg viewBox="0 0 584 380" className="khn-network" role="img"
    aria-label="Two inputs, hidden layers with four and three neurons, one sigmoid output">
    {weights.map((layer, i) => layer.map((row, j) => row.slice(0, -1).map((w, k) =>
      <line key={[i,j,k].join('-')} x1={x(i)} y1={y(i,k)} x2={x(i+1)} y2={y(i+1,j)}
        stroke={w < 0 ? 'var(--khn-warm)' : 'var(--kh-accent)'} strokeDasharray={w < 0 ? '6 4' : ''}
        strokeOpacity=".8" strokeWidth={0.8 + Math.min(4, Math.abs(w))}>
        <title>Weight {w.toFixed(3)}</title>
      </line>)))}
    {states.map((layer, i) => <g key={i} textAnchor="middle" fill="var(--kh-ink)">
      <text y="32" x={x(i)} fontSize="16">{['Input', 'Hidden 1', 'Hidden 2', 'Output'][i]}</text>
      {layer.map((v, j) => <g key={j}>
        <circle cx={x(i)} cy={y(i,j)} r={30} fill="var(--kh-panel)" stroke="var(--kh-accent)" strokeWidth={2}/>
        <text x={x(i)} y={y(i,j)+5} fontSize="15">{v.toFixed(2)}</text>
      </g>)}
    </g>)}
  </svg>
}

function Boundary({ frame, trainer, probe }: { frame: Frame; trainer: Trainer; probe: Point }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d')
    if (!ctx) return
    const size = ctx.canvas.width
    const step = 8
    for (let y = 0; y < size; y += step) {
      for (let x = 0; x < size; x += step) {
        const input = [(2*x+step)/size - 1, 1 - (2*y+step)/size]
        const p = forward(frame.weights, input, trainer.fn).at(-1)![0]
        ctx.fillStyle = p >= 0.5 ? '#623c44' : '#2d3675'
        ctx.fillRect(x, y, step, step)
      }
    }
    for (const point of [...trainer.train, ...trainer.validation, probe]) {
      const [x,y] = point.input
      ctx.beginPath()
      ctx.arc((x+1)*size/2, (1-y)*size/2, point === probe ? 8 : 4, 0, 2*Math.PI)
      ctx.fillStyle = point.label ? '#ffac8a' : '#b5ceff'
      ctx.fill()
      ctx.strokeStyle = point === probe ? '#fff' : '#141629'
      ctx.lineWidth = point === probe ? 3 : 1.5
      ctx.stroke()
    }
  }, [frame, trainer, probe])
  return <canvas ref={canvas} width={400} height={400} role="img"
    aria-label="Predicted regions and labeled data. The selected validation point has a white ring."/>
}

function LossCurve({ history }: { history: Metrics[] }) {
  const max = Math.max(0.1, ...history.map(m => Math.max(m.loss, m.validationLoss)))
  function path(key: 'loss' | 'validationLoss') {
    return history.map((m, i) =>
      [8 + i * 304 / Math.max(1, history.length - 1), 110 - m[key] * 98 / max].join(',')).join(' ')
  }
  return <div className="kh-card">
    <h4 className="kh-title">Loss curve</h4>
    <div className="khn-legend"><span>Training</span><span>Validation</span></div>
    <svg viewBox="0 0 320 122" aria-label="Cross-entropy loss over training epochs" role="img" fill="none">
      {[10,35,60,85,110].map(y => <line key={y} x1="8" x2="312" y1={y} y2={y}
        stroke="var(--kh-border)" strokeDasharray="3 4"/>)}
      <polyline points={path('loss')} stroke="var(--kh-accent)" strokeWidth="2"/>
      <polyline points={path('validationLoss')} stroke="var(--khn-warm)" strokeWidth="2" strokeDasharray="5 3"/>
    </svg>
    <p className="kh-mono">Validation loss {history.at(-1)!.validationLoss.toFixed(3)}</p>
  </div>
}

function TrainingRun({ dataset, fn, rate }: { dataset: Dataset; fn: Activation; rate: number }) {
  const [trainer] = useState(() => createTrainer(dataset, fn))
  const [frame, setFrame] = useState(() => trainer.snapshot())
  const [history, setHistory] = useState([frame.metrics])
  const [running, setRunning] = useState(false)
  const [index, setIndex] = useState(0)
  const [saveError, setSaveError] = useState(false)
  const attempted = frame.epoch > 0
  useEffect(() => {
    if (!attempted) return
    const event_id = Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
    api.post(base + '/me/learning-events', { slug: 'neural-networks', event: 'lab', event_id })
      .then(() => window.dispatchEvent(new Event('hub-progress')))
      .catch(() => setSaveError(true))
  }, [attempted])
  const probe = trainer.validation[index]
  const done = frame.epoch >= maxEpochs
  const advance = useCallback(() => {
    trainer.step(rate)
    const next = trainer.snapshot()
    setFrame(next)
    setHistory(h => [...h, next.metrics])
    if (next.epoch >= maxEpochs) setRunning(false)
  }, [trainer, rate])
  useEffect(() => {
    if (!running) return
    const timer = window.setInterval(() => {
      if (!document.hidden) advance()
    }, 55)
    return () => window.clearInterval(timer)
  }, [advance, running])

  return <>
    <div className="khn-row">
      <button className="kh-btn" disabled={done} onClick={() => setRunning(!running)}>
        {done ? 'Finished' : running ? 'Pause' : frame.epoch ? 'Resume' : 'Train'}
      </button>
      <button className="kh-btn secondary" disabled={running || done} onClick={advance}>Step</button>
      <span className="kh-chip">Epoch {frame.epoch} / {maxEpochs}</span>
      {saveError && <span role="status">Could not save lab progress. Training still runs locally.</span>}
    </div>
    <div className="khn-columns">
      <div className="kh-card kh-stack">
        <div className="khn-row"><h3 className="kh-title">Network topology</h3>
          <span className="kh-chip">{sizes.join(' → ')}</span></div>
        <div className="khn-legend"><span>Positive weight</span><span>Negative weight</span></div>
        <Network weights={frame.weights} fn={fn} probe={probe}/>
        <p className="kh-mono">31 parameters · Adam · 160 training samples</p>
        <label>Inspect validation point {index + 1} of {trainer.validation.length}
          <input type="range" min="0" max={trainer.validation.length - 1} value={index}
            onChange={e => setIndex(Number(e.target.value))}/>
        </label>
        <p className="kh-desc">Each node shows its value for the circled point. The output estimates
          the probability of class 1. This point belongs to class {probe.label}.</p>
        <p className="kh-desc">Try linear activation on the spiral. Can a straight decision boundary separate both classes?</p>
      </div>
      <div className="kh-stack">
        <div className="khn-stats">
          <div className="kh-card"><span className="kh-mono">Training loss</span><strong>{frame.metrics.loss.toFixed(3)}</strong></div>
          <div className="kh-card"><span className="kh-mono">Val. accuracy</span><strong>{(frame.metrics.accuracy*100).toFixed(1)}%</strong></div>
        </div>
        <LossCurve history={history}/>
        <div className="kh-card">
          <div className="khn-row"><h4 className="kh-title">Decision boundary</h4><span className="kh-chip">{dataset}</span></div>
          <Boundary frame={frame} trainer={trainer} probe={probe}/>
          <p className="kh-desc">Blue marks class 0 and orange marks class 1. Shading shows predictions.</p>
        </div>
      </div>
    </div>
  </>
}

export default function NeuralLab() {
  const [dataset, setDataset] = useState<Dataset>('Spiral')
  const [activation, setActivation] = useState<Activation>('ReLU')
  const [rate, setRate] = useState(0.03)
  const [run, setRun] = useState(0)
  return <section className="khn kh-stack">
    <div><div className="kh-tag">AI lab</div><h2 className="kh-title">Neural network</h2>
      <p className="kh-desc">Train a classifier in your browser. Changing the dataset or activation restarts training.</p></div>
    <div className="khn-row">
      <label>Dataset<select className="kh-input" value={dataset} onChange={e => setDataset(e.target.value as Dataset)}>
        {datasets.map(d => <option key={d}>{d}</option>)}</select></label>
      <label>Activation<select className="kh-input" value={activation} onChange={e => setActivation(e.target.value as Activation)}>
        {activations.map(a => <option key={a}>{a}</option>)}</select></label>
      <label>Learning rate<select className="kh-input" value={rate} onChange={e => setRate(Number(e.target.value))}>
        {[0.001,0.01,0.03,0.1].map(r => <option key={r}>{r}</option>)}</select></label>
      <button className="kh-btn secondary" onClick={() => setRun(r => r + 1)}>Reset</button>
    </div>
    <TrainingRun key={[dataset,activation,run].join('-')} dataset={dataset} fn={activation} rate={rate}/>
  </section>
}
