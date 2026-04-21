import { atom } from 'jotai';
import { Note } from './data';
import { atomWithMMKV } from './storage';
import type { ModelId } from './models';

export interface AudioState {
  noteId: string | null;
  note: Note | null;
  posMs: number;
  playing: boolean;
}

// Transient — not persisted (resets on app launch)
export const audioAtom = atom<AudioState>({
  noteId: null,
  note: null,
  posMs: 0,
  playing: false,
});

// Persisted settings via MMKV
export const themeAtom = atomWithMMKV<'dark' | 'amber' | 'cyan'>('theme', 'dark');
export const accentAtom = atomWithMMKV<'blue' | 'amber' | 'cyan'>('accent', 'blue');
export type FontTheme = 'mono' | 'grotesk' | 'serif';
export const fontThemeAtom = atomWithMMKV<FontTheme>('fontTheme', 'mono');

// Persisted playback position per note (noteId → posMs)
export const savedPositionsAtom = atomWithMMKV<Record<string, number>>('savedPositions', {});

// Onboarding
export const onboardingDoneAtom = atomWithMMKV<boolean>('onboardingDone', false);

// User-defined categories
export interface CustomCategory {
  key: string;
  label: string;
}
export const customCategoriesAtom = atomWithMMKV<CustomCategory[]>('customCategories', []);

// Per-note category overrides (noteId → categoryKey)
export const noteCategoryOverridesAtom = atomWithMMKV<Record<string, string>>('noteCategoryOverrides', {});

// Model management
export interface DownloadedModel {
  path: string;
  sizeBytes: number;
  downloadedAt: number;
}

export const downloadedModelsAtom = atomWithMMKV<Partial<Record<ModelId, DownloadedModel>>>(
  'downloadedModels',
  {},
);
export const activeModelIdAtom = atomWithMMKV<ModelId | null>('activeModelId', null);

// Transient download progress (not persisted) — modelId → 0..1
export const downloadProgressAtom = atom<Record<string, number>>({});
