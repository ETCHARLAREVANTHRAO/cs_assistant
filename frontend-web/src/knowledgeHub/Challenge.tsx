import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { base, lesson, useHub } from './shared';

interface Problem {
  title: string;
  description: string;
  sample: string;
  expected: string;
  languages: string[];
  judge_enabled: boolean;
}

export default function Challenge({ slug }: { slug: string }) {
  const problems = useHub<Problem[]>('/coding/problems?slug=' + encodeURIComponent(slug));
  const problem = problems.data?.[0];
  const [language, setLanguage] = useState('python');
  const [code, setCode] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit() {
    setBusy(true);
    try {
      const { data } = await api.post(base + '/coding/submissions', { problem: slug, code, language });
      setStatus(data.status + ' · ' + data.passed + ' / ' + data.total + ' checks passed');
      window.dispatchEvent(new Event('hub-progress'));
    } catch {
      setStatus('Unable to grade this submission. Please retry later.');
    } finally {
      setBusy(false);
    }
  }
  if (!problem) return null;
  return (
    <section className="kh-card kh-stack">
      <div className="kh-mono">Coding challenge</div>
      <h3 className="kh-title">{problem.title}</h3>
      <p>{problem.description}</p>
      <div className="kh-grid">
        <div className="kha-block">
          Sample input<pre>{problem.sample}</pre>
        </div>
        <div className="kha-block">
          Expected output<pre>{problem.expected}</pre>
        </div>
      </div>
      {problem.judge_enabled ? (
        <>
          <select
            className="kh-input"
            aria-label="Submission language"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
          >
            {problem.languages.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
          <textarea
            className="kha-editor"
            aria-label="Solution"
            rows={10}
            maxLength={20000}
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          <p className="kh-desc">Submitting sends this solution to the configured grading service.</p>
          <button className="kh-btn" disabled={busy || !code.trim()} onClick={submit}>
            Submit solution
          </button>
          <span role="status">{status}</span>
        </>
      ) : (
        <p className="kh-desc">
          Automatic grading is off. Use the sample values in your code and compare the output.
        </p>
      )}
      <Link className="kh-link" to={lesson(slug, 'code')}>
        Open Coding Studio
      </Link>
    </section>
  );
}
