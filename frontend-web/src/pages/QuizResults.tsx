import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Layout from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { pyqGetLatestPracticeResult, type PYQResult } from '../services/api';
import { AttemptResult } from './PYQResult';

export default function QuizResults() {
  const { currentUser } = useAuth();
  return <LatestPracticeResult key={currentUser?.uid} />;
}

function LatestPracticeResult() {
  const [result, setResult] = useState<PYQResult | null>();
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    pyqGetLatestPracticeResult()
      .then(data => {
        if (active) setResult(data);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => { active = false; };
  }, []);

  if (result) return <AttemptResult result={result} />;

  return (
    <Layout activePage="quiz" title="Practice Results">
      <div className="max-w-xl mx-auto text-center py-20 px-4">
        {error ? (
          <p role="alert" className="text-error">Could not load your practice results. Please refresh to try again.</p>
        ) : result === undefined ? (
          <p role="status" className="text-text-muted">Loading practice results…</p>
        ) : (
          <>
            <h1 className="text-2xl font-bold text-text-primary">No practice results yet</h1>
            <p className="mt-2 mb-6 text-text-muted">Complete a quiz to see your score and review your answers.</p>
            <Link to="/quiz" className="inline-block rounded-xl bg-primary px-6 py-3 text-sm font-bold text-white">
              Start a quiz
            </Link>
          </>
        )}
      </div>
    </Layout>
  );
}
