// Thin wrapper over localStorage so persistence can later be swapped for
// IndexedDB without touching call sites. All app persistence goes through here.
const PREFIX = 'beatkeeper:';

export function loadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveJSON(key: string, value: unknown): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // storage full or blocked; app still works in-memory
  }
}

export function removeKey(key: string): void {
  try {
    localStorage.removeItem(PREFIX + key);
  } catch {
    // ignore
  }
}

export function clearAllData(): void {
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(PREFIX)) keys.push(k);
    }
    keys.forEach((k) => localStorage.removeItem(k));
  } catch {
    // ignore
  }
}

export const STORAGE_KEYS = {
  metronome: 'metronome',
  songs: 'songs',
  setlists: 'setlists',
  settings: 'settings',
  ui: 'ui',
  generalNotes: 'general-notes',
  tapStats: 'tap-stats',
  seeded: 'seeded',
} as const;
