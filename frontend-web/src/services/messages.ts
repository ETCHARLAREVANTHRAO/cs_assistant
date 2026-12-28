import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from './api';

export interface Member {
  id: string;
  name: string;
}

export interface Thread {
  id: string;
  member: Member;
  status: 'accepted' | 'pending' | 'declined';
  incoming: boolean;
  unread: number;
  last_text: string;
  updated_at: string;
}

export interface Message {
  id: string;
  text: string;
  mine: boolean;
  created_at: string;
}

export interface HistoryPage {
  thread: Thread;
  messages: Message[];
  has_more: boolean;
}

const inboxChanged = 'mycsassistant:inbox-changed';

export function refreshInbox() {
  window.dispatchEvent(new Event(inboxChanged));
}

// Keep the drawer badge and the active inbox in sync without polling hidden tabs.
function useInboxData<T>(path: string, interval: number) {
  const { currentUser } = useAuth();
  const uid = currentUser?.uid;
  const [result, setResult] = useState<{ uid: string; data?: T; error?: string }>();
  useEffect(() => {
    if (!uid) return;
    let request: AbortController | undefined;
    const load = async (event?: Event) => {
      if (document.hidden || (!event && request)) return;
      request?.abort();
      request = new AbortController();
      const { signal } = request;
      try {
        const { data } = await api.get<T>(path, { signal });
        if (!signal.aborted) setResult({ uid, data });
      } catch {
        if (!signal.aborted) {
          setResult(previous => ({
            uid,
            data: previous?.uid === uid ? previous.data : undefined,
            error: 'Could not refresh messages.',
          }));
        }
      } finally {
        if (!signal.aborted) request = undefined;
      }
    };
    void load();
    const timer = window.setInterval(load, interval);
    window.addEventListener(inboxChanged, load);
    document.addEventListener('visibilitychange', load);
    return () => {
      request?.abort();
      clearInterval(timer);
      window.removeEventListener(inboxChanged, load);
      document.removeEventListener('visibilitychange', load);
    };
  }, [path, interval, uid]);
  return result?.uid === uid ? result : undefined;
}

export function useUnreadMessages() {
  const result = useInboxData<{ unread: number }>('/messages/unread', 45000);
  return result?.data?.unread ?? 0;
}

export function useInbox() {
  return useInboxData<{ threads: Thread[]; blocked: Member[] }>('/messages/threads', 7000);
}

export async function setMemberBlocked(memberId: string, enabled: boolean) {
  const url = '/messages/members/' + encodeURIComponent(memberId) + '/block';
  if (enabled) await api.post(url);
  else await api.delete(url);
  refreshInbox();
}

export async function reportMessage(threadId: string, messageId: string, reason: string) {
  await api.post(`/messages/threads/${encodeURIComponent(threadId)}/messages/${encodeURIComponent(messageId)}/report`, { reason });
}

export async function findMembers(query: string, signal: AbortSignal) {
  const { data } = await api.get<{ members: Member[] }>('/messages/members', {
    params: { q: query }, signal,
  });
  return data.members;
}

export async function getMember(id: string, signal: AbortSignal) {
  const { data } = await api.get<Member>('/messages/members/' + encodeURIComponent(id), { signal });
  return data;
}

export async function getHistory(id: string, signal?: AbortSignal, before?: string) {
  const { data } = await api.get<HistoryPage>('/messages/threads/' + encodeURIComponent(id), {
    params: { before }, signal,
  });
  return data;
}

export async function sendMessage(recipientId: string, text: string) {
  const { data } = await api.post<{ thread: Thread }>('/messages/send', { recipient_id: recipientId, text });
  return data.thread;
}

export async function respondToRequest(id: string, action: 'accept' | 'decline') {
  await api.post('/messages/threads/' + encodeURIComponent(id) + '/' + action);
}

export async function markThreadRead(id: string, lastId: string) {
  await api.post('/messages/threads/' + encodeURIComponent(id) + '/read', null, {
    params: { last_id: lastId },
  });
}
