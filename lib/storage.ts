import { createMMKV } from 'react-native-mmkv';
import { atomWithStorage } from 'jotai/utils';

export const storage = createMMKV({ id: 'deep-focus' });

function mmkvStorage<T>() {
  return {
    getItem: (key: string, initialValue: T): T => {
      const raw = storage.getString(key);
      if (raw === undefined) return initialValue;
      try { return JSON.parse(raw) as T; } catch { return initialValue; }
    },
    setItem: (key: string, value: T): void => {
      storage.set(key, JSON.stringify(value));
    },
    removeItem: (key: string): void => {
      storage.remove(key);
    },
  };
}

export function atomWithMMKV<T>(key: string, initial: T) {
  return atomWithStorage<T>(key, initial, mmkvStorage<T>());
}
