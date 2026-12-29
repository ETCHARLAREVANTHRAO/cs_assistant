import { useEffect, useState } from 'react';
import { api } from './api';
import type { UsageReport } from './usageReport';

interface AccountMetrics {
  topics_completed: number;
  topics_total: number;
  minutes: number;
  attempts: number;
  streak: number;
}

export async function getAccountMetrics() {
  return (await api.get<AccountMetrics>('/metrics/account')).data;
}

export async function getUsageMetrics() {
  return (await api.get<UsageReport>('/metrics/usage')).data;
}

export function useUserMetrics<T>(uid: string | undefined, load: () => Promise<T>) {
  const [result, setResult] = useState<{ uid: string; data: T | null }>();
  useEffect(() => {
    if (!uid) return;
    let active = true;
    load().then(
      data => { if (active) setResult({ uid, data }); },
      () => { if (active) setResult({ uid, data: null }); },
    );
    return () => { active = false; };
  }, [uid, load]);
  return uid && result?.uid === uid ? result.data : undefined;
}
