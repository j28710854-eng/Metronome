import { create } from 'zustand';
import type { Settings, TabId } from '@/types';
import { STORAGE_KEYS, loadJSON, saveJSON } from '@/utils/storage';

interface UiState {
  tab: TabId;
  setTab: (t: TabId) => void;
}

export const useUi = create<UiState>((set) => ({
  tab: loadJSON<TabId>(STORAGE_KEYS.ui, 'metronome'),
  setTab: (tab) => set({ tab }),
}));

useUi.subscribe((s) => saveJSON(STORAGE_KEYS.ui, s.tab));

const defaultSettings: Settings = {
  theme: 'dark',
  a4: 440,
  preferFlats: false,
  largeText: false,
  sound: 'click',
};

interface SettingsState extends Settings {
  patch: (p: Partial<Settings>) => void;
}

export const useSettings = create<SettingsState>((set) => ({
  ...loadJSON<Settings>(STORAGE_KEYS.settings, defaultSettings),
  patch: (p) => set(p),
}));

useSettings.subscribe((s) => {
  const { patch, ...rest } = s;
  saveJSON(STORAGE_KEYS.settings, rest);
});
