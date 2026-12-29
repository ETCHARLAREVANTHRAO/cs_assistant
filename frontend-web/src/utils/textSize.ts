import { readPreference, writePreference } from './preferences';

export const textSizes = ['small', 'default', 'large'] as const;
export type TextSize = (typeof textSizes)[number];

const key = 'interfaceTextSize';

export function readTextSize(): TextSize {
  const saved = readPreference(key);
  return textSizes.find(value => value === saved) ?? 'default';
}

export function applyTextSize(size: TextSize) {
  document.documentElement.dataset.textSize = size;
  writePreference(key, size);
}
