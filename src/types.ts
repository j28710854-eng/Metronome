export type AccentState = 'strong' | 'medium' | 'normal' | 'muted';

export type Subdivision =
  | 'off'
  | 'quarter'
  | 'eighth'
  | 'triplet'
  | 'sixteenth'
  | 'quintuplet'
  | 'swing';

export type ClickSoundId = 'click' | 'wood' | 'beep' | 'cowbell' | 'hihat';

export interface TimeSignature {
  num: number; // 1-16
  den: number; // 2 | 4 | 8 | 16
}

export interface TempoMapRow {
  id: string;
  bars: number; // number of bars in this section
  timeSig: TimeSignature;
  bpm: number;
  ramp: boolean; // gradual ramp to next row's tempo
}

export interface Accents {
  // per-beat accent state, length follows time signature numerator
  [beat: number]: AccentState;
}

export interface SpeedTrainerConfig {
  enabled: boolean;
  stepBpm: number; // increase per interval
  everyBars: number;
  targetBpm: number;
}

export interface CountInConfig {
  enabled: boolean;
  bars: number; // 1 or 2
}

export interface TempoMapOptions {
  loopMode: 'off' | 'all' | 'range';
  loopStartRow: number; // inclusive, used for 'range'
  loopEndRow: number; // inclusive, used for 'range'
  onEnd: 'stop' | 'lastTempo';
}

export interface MetronomeState {
  bpm: number;
  timeSig: TimeSignature;
  accents: Accents;
  sound: ClickSoundId;
  masterVolume: number; // 0..1
  muted: boolean;
  subdivision: Subdivision;
  subdivisionVolume: number; // 0..1
  countIn: CountInConfig;
  speedTrainer: SpeedTrainerConfig;
  tempoMap: TempoMapRow[];
  tempoMapEnabled: boolean;
  tempoMapOptions: TempoMapOptions;
  vibration: boolean;
  flashMode: boolean;
  keepAwake: boolean;
}

export interface Song {
  id: string;
  title: string;
  artist: string;
  bpm: number;
  timeSig: TimeSignature;
  keyRoot: number; // 0 = C ... 11 = B
  keyScale: string; // scale type id
  tags: string[];
  notes: string;
  tempoMap: TempoMapRow[];
  accents: Accents;
  sound: ClickSoundId;
  createdAt: number;
  updatedAt: number;
  lastUsedAt: number;
}

export interface Setlist {
  id: string;
  name: string;
  songIds: string[];
  createdAt: number;
}

export type TabId = 'songs' | 'metronome' | 'tuner' | 'tap' | 'notes';

export interface TapSession {
  taps: number[]; // performance.now() timestamps
  mode: 'bpm' | 'counter';
}

export interface Settings {
  theme: 'dark' | 'light';
  a4: number; // 410-480
  preferFlats: boolean;
  largeText: boolean;
  sound: ClickSoundId;
}
