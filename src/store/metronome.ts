import { create } from 'zustand';
import type { MetronomeState, TempoMapRow } from '@/types';
import { STORAGE_KEYS, loadJSON, saveJSON } from '@/utils/storage';
import { clampBpm, uid } from '@/utils/music';

const defaultState: MetronomeState = {
  bpm: 100,
  timeSig: { num: 4, den: 4 },
  accents: { 0: 'strong' },
  sound: 'click',
  masterVolume: 0.8,
  muted: false,
  subdivision: 'off',
  subdivisionVolume: 0.6,
  countIn: { enabled: false, bars: 1 },
  speedTrainer: { enabled: false, stepBpm: 5, everyBars: 4, targetBpm: 140 },
  tempoMap: [],
  tempoMapEnabled: false,
  tempoMapOptions: { loopMode: 'off', loopStartRow: 0, loopEndRow: 0, onEnd: 'stop' },
  vibration: false,
  flashMode: false,
  keepAwake: true,
};

interface MetronomeStore extends MetronomeState {
  setBpm: (bpm: number) => void;
  setTimeSig: (num: number, den: number) => void;
  cycleAccent: (beat: number) => void;
  setAccent: (beat: number, state: MetronomeState['accents'][number]) => void;
  setAccents: (a: MetronomeState['accents']) => void;
  patch: (p: Partial<MetronomeState>) => void;
  setTempoMap: (rows: TempoMapRow[]) => void;
  reset: () => void;
}

function normalizeAccents(accents: MetronomeState['accents'], num: number) {
  const next: MetronomeState['accents'] = {};
  for (let i = 0; i < num; i++) {
    next[i] = accents[i] ?? 'normal';
  }
  return next;
}

export const useMetronome = create<MetronomeStore>((set, get) => ({
  ...loadJSON(STORAGE_KEYS.metronome, defaultState),
  setBpm: (bpm) => set({ bpm: clampBpm(bpm) }),
  setTimeSig: (num, den) =>
    set((s) => ({
      timeSig: { num, den },
      accents: normalizeAccents(s.accents, num),
    })),
  cycleAccent: (beat) =>
    set((s) => {
      const order = ['strong', 'medium', 'normal', 'muted'] as const;
      const cur = s.accents[beat] ?? 'normal';
      const next = order[(order.indexOf(cur) + 1) % order.length];
      return { accents: { ...s.accents, [beat]: next } };
    }),
  setAccent: (beat, state) => set((s) => ({ accents: { ...s.accents, [beat]: state } })),
  setAccents: (a) => set({ accents: a }),
  patch: (p) => set(p),
  setTempoMap: (rows) => set({ tempoMap: rows }),
  reset: () => set({ ...defaultState }),
}));

// --- persistence subscription ---
useMetronome.subscribe((state) => {
  const {
    setBpm, setTimeSig, cycleAccent, setAccent, setAccents, patch, setTempoMap, reset,
    ...data
  } = state;
  saveJSON(STORAGE_KEYS.metronome, data);
});

export function newTempoMapRow(bpm = 120, num = 4, den = 4): TempoMapRow {
  return { id: uid(), bars: 8, timeSig: { num, den }, bpm, ramp: false };
}

export { normalizeAccents };
