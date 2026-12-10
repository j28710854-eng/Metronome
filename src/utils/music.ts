import type { AccentState, Subdivision, TimeSignature } from '@/types';

export const NOTE_NAMES_SHARP = [
  'C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B',
];
export const NOTE_NAMES_FLAT = [
  'C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B',
];

export const SCALES: { id: string; name: string; steps: number[] }[] = [
  { id: 'major', name: 'Major', steps: [0, 2, 4, 5, 7, 9, 11] },
  { id: 'minor', name: 'Minor', steps: [0, 2, 3, 5, 7, 8, 10] },
  { id: 'dorian', name: 'Dorian', steps: [0, 2, 3, 5, 7, 9, 10] },
  { id: 'mixolydian', name: 'Mixolydian', steps: [0, 2, 4, 5, 7, 9, 10] },
  { id: 'lydian', name: 'Lydian', steps: [0, 2, 4, 6, 7, 9, 11] },
  { id: 'phrygian', name: 'Phrygian', steps: [0, 1, 3, 5, 7, 8, 10] },
  { id: 'locrian', name: 'Locrian', steps: [0, 1, 3, 5, 6, 8, 10] },
  { id: 'harmonicMinor', name: 'Harmonic Minor', steps: [0, 2, 3, 5, 7, 8, 11] },
  { id: 'melodicMinor', name: 'Melodic Minor', steps: [0, 2, 3, 5, 7, 9, 11] },
  { id: 'blues', name: 'Blues', steps: [0, 3, 5, 6, 7, 10] },
  { id: 'pentatonicMajor', name: 'Major Pentatonic', steps: [0, 2, 4, 7, 9] },
  { id: 'pentatonicMinor', name: 'Minor Pentatonic', steps: [0, 3, 5, 7, 10] },
];

export function keyName(root: number, scale: string, flats: boolean): string {
  const names = flats ? NOTE_NAMES_FLAT : NOTE_NAMES_SHARP;
  const s = SCALES.find((sc) => sc.id === scale);
  return `${names[root] ?? '?'} ${s ? s.name : scale}`;
}

export const TIME_SIG_PRESETS: { label: string; num: number; den: number }[] = [
  { label: '2/4', num: 2, den: 4 },
  { label: '3/4', num: 3, den: 4 },
  { label: '4/4', num: 4, den: 4 },
  { label: '5/4', num: 5, den: 4 },
  { label: '6/8', num: 6, den: 8 },
  { label: '7/8', num: 7, den: 8 },
  { label: '9/8', num: 9, den: 8 },
  { label: '12/8', num: 12, den: 8 },
];

export const SUBDIVISIONS: { id: Subdivision; label: string; perBeat: number }[] = [
  { id: 'off', label: 'Off', perBeat: 1 },
  { id: 'quarter', label: 'Quarter', perBeat: 1 },
  { id: 'eighth', label: 'Eighths', perBeat: 2 },
  { id: 'triplet', label: 'Triplets', perBeat: 3 },
  { id: 'sixteenth', label: 'Sixteenths', perBeat: 4 },
  { id: 'quintuplet', label: 'Quintuplets', perBeat: 5 },
  { id: 'swing', label: 'Swing 8ths', perBeat: 2 },
];

export function subdivisionPerBeat(s: Subdivision): number {
  return SUBDIVISIONS.find((d) => d.id === s)?.perBeat ?? 1;
}

// How many seconds the named note lasts, given bpm and the denominator
// (den=4 -> quarter note = beat unit).
export function secondsPerBeat(bpm: number, den: number): number {
  return 60 / bpm / (den / 4);
}

// seconds per metronome beat for a given time signature (beat = denominator)
export function beatDuration(bpm: number, ts: TimeSignature): number {
  return 60 / bpm * (4 / ts.den);
}

export function clampBpm(bpm: number): number {
  return Math.min(300, Math.max(20, Math.round(bpm * 10) / 10));
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

export const ACCENT_ORDER: AccentState[] = ['strong', 'medium', 'normal', 'muted'];

export function nextAccent(s: AccentState): AccentState {
  const i = ACCENT_ORDER.indexOf(s);
  return ACCENT_ORDER[(i + 1) % ACCENT_ORDER.length];
}

export function accentLabel(s: AccentState): string {
  switch (s) {
    case 'strong': return 'Strong';
    case 'medium': return 'Medium';
    case 'normal': return 'Normal';
    case 'muted': return 'Silent';
  }
}

export interface TunerTarget {
  note: string; // display name
  midi: number;
  freq: number;
}

// Presets: string name + frequency (A4 = 440).
export interface InstrumentPreset {
  id: string;
  name: string;
  strings: { label: string; midi: number }[];
}

function midiToFreq(midi: number, a4 = 440): number {
  return a4 * Math.pow(2, (midi - 69) / 12);
}

function string(label: string, midi: number): { label: string; midi: number } {
  return { label, midi };
}

export const INSTRUMENT_PRESETS: InstrumentPreset[] = [
  { id: 'chromatic', name: 'Chromatic (any)', strings: [] },
  {
    id: 'guitar',
    name: 'Guitar (Standard)',
    strings: [string('E2', 40), string('A2', 45), string('D3', 50), string('G3', 55), string('B3', 59), string('E4', 64)],
  },
  {
    id: 'guitar-drop-d',
    name: 'Guitar (Drop D)',
    strings: [string('D2', 38), string('A2', 45), string('D3', 50), string('G3', 55), string('B3', 59), string('E4', 64)],
  },
  {
    id: 'guitar-dadgad',
    name: 'Guitar (DADGAD)',
    strings: [string('D2', 38), string('A2', 45), string('D3', 50), string('G3', 55), string('A3', 57), string('D4', 62)],
  },
  {
    id: 'guitar-open-g',
    name: 'Guitar (Open G)',
    strings: [string('D2', 38), string('G2', 43), string('D3', 50), string('G3', 55), string('B3', 59), string('D4', 62)],
  },
  { id: 'bass4', name: 'Bass (4-string)', strings: [string('E1', 28), string('A1', 33), string('D2', 38), string('G2', 43)] },
  { id: 'bass5', name: 'Bass (5-string)', strings: [string('B0', 23), string('E1', 28), string('A1', 33), string('D2', 38), string('G2', 43)] },
  { id: 'ukulele', name: 'Ukulele', strings: [string('G4', 67), string('C4', 60), string('E4', 64), string('A4', 69)] },
  { id: 'violin', name: 'Violin', strings: [string('G3', 55), string('D4', 62), string('A4', 69), string('E5', 76)] },
  { id: 'viola', name: 'Viola', strings: [string('C3', 48), string('G3', 55), string('D4', 62), string('A4', 69)] },
  { id: 'cello', name: 'Cello', strings: [string('C2', 36), string('G2', 43), string('D3', 50), string('A3', 57)] },
  { id: 'banjo', name: 'Banjo', strings: [string('G4', 67), string('D3', 50), string('G3', 55), string('B3', 59), string('D4', 62)] },
  { id: 'mandolin', name: 'Mandolin', strings: [string('G3', 55), string('D4', 62), string('A4', 69), string('E5', 76)] },
];

export { midiToFreq };

export function midiToName(midi: number, flats: boolean): string {
  const names = flats ? NOTE_NAMES_FLAT : NOTE_NAMES_SHARP;
  const name = names[((midi % 12) + 12) % 12];
  const octave = Math.floor(midi / 12) - 1;
  return `${name}${octave}`;
}
