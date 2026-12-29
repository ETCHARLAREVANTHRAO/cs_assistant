import type { NavigateFunction } from 'react-router-dom';
import type { KnowledgeMode } from '../../services/api';

export function openChatSource(
  mode: KnowledgeMode,
  userId: string,
  draft: string,
  navigate: NavigateFunction,
) {
  if (mode === 'hybrid') return;

  // Keep the source and unsent question on the chat entry when the user goes Back.
  navigate('/chat', { replace: true, state: { chatSource: { userId, mode, draft } } });
  navigate(mode === 'local' ? '/documents' : '/pyq');
}
