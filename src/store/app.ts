import { create } from 'zustand';
import { STORAGE_KEYS, loadJSON, saveJSON } from '@/utils/storage';

export interface GeneralNotesState {
  text: string;
  setText: (t: string) => void;
}

export const useGeneralNotes = create<GeneralNotesState>((set) => ({
  text: loadJSON<string>(STORAGE_KEYS.generalNotes, ''),
  setText: (text) => set({ text }),
}));

useGeneralNotes.subscribe((s) => saveJSON(STORAGE_KEYS.generalNotes, s.text));

export interface LoadedSongRef {
  id: string;
  name: string;
  fromSetlist?: string;
}

interface AppStatusState {
  loadedSong: LoadedSongRef | null;
  setLoadedSong: (ref: LoadedSongRef | null) => void;
  notesPanelSongId: string | null;
  setNotesPanelSongId: (id: string | null) => void;
}

export const useAppStatus = create<AppStatusState>((set) => ({
  loadedSong: null,
  setLoadedSong: (loadedSong) => set({ loadedSong }),
  notesPanelSongId: null,
  setNotesPanelSongId: (notesPanelSongId) => set({ notesPanelSongId }),
}));
