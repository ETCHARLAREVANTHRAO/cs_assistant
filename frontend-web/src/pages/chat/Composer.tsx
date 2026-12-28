import {
  useLayoutEffect,
  type KeyboardEventHandler,
  type RefObject,
  type ReactNode,
} from 'react';
import type { KnowledgeMode } from '../../services/api';

interface Props {
  input: string;
  change: (value: string) => void;
  field: RefObject<HTMLTextAreaElement | null>;
  onKeyDown: KeyboardEventHandler<HTMLTextAreaElement>;
  send: () => void;
  disabled: boolean;
  mode: KnowledgeMode;
  modes: { key: KnowledgeMode; label: string; desc: string }[];
  select: (mode: KnowledgeMode) => void;
  tools: ReactNode;
  status: string;
}

export function Composer({
  input,
  change,
  field,
  onKeyDown,
  send,
  disabled,
  mode,
  modes,
  select,
  tools,
  status,
}: Props) {
  useLayoutEffect(() => {
    const area = field.current;
    if (!area) return;
    area.style.height = 'auto';
    area.style.height = area.scrollHeight + 'px';
  }, [input, field]);
  return (
    <div className="cs-composer">
      <div className="cs-box">
        <textarea
          ref={field}
          value={input}
          onChange={(e) => change(e.target.value)}
          onKeyDown={onKeyDown}
          rows={1}
          placeholder="Ask anything about GATE CS..."
          aria-label="Ask the GATE CS assistant"
        />
        <div className="cs-controls">
          {tools}
          <label className="cs-mode">
            <svg
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              aria-hidden="true"
            >
              <path d="M10 3Q10 12 1 13Q10 14 10 23Q11 14 19 13Q11 12 10 3ZM19 1v8m-4-4h8" />
            </svg>
            <select
              aria-label="Answer source"
              title={modes.find((m) => m.key === mode)?.desc}
              value={mode}
              onChange={(e) => select(e.target.value as KnowledgeMode)}
            >
              {modes.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.label}
                </option>
              ))}
            </select>
            <svg
              width="12"
              height="12"
              viewBox="0 0 12 12"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              aria-hidden="true"
            >
              <path d="m2 4 4 4 4-4" />
            </svg>
          </label>
          <button
            className="cs-send"
            aria-label="Send message"
            onClick={send}
            disabled={disabled}
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M12 20V4m-7 7 7-7 7 7" />
            </svg>
          </button>
        </div>
      </div>
      <div className="cs-status">
        <span>{status}</span>
        <span>Shift + Enter for new line</span>
      </div>
    </div>
  );
}
