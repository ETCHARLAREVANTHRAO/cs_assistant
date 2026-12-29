// Keep display choices across client-side navigation when browser storage is blocked.
const temporary = new Map<string, string>();

export function readPreference(key: string): string | null {
  if (temporary.has(key)) return temporary.get(key)!;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writePreference(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
    temporary.delete(key);
  } catch {
    temporary.set(key, value);
  }
}
