import { create } from 'zustand';
import type { Song, Setlist } from '@/types';
import { STORAGE_KEYS, loadJSON, saveJSON } from '@/utils/storage';
import { uid } from '@/utils/music';

interface SongsStore {
  songs: Song[];
  setlists: Setlist[];
  addSong: (song?: Partial<Song>) => Song;
  updateSong: (id: string, patch: Partial<Song>) => void;
  deleteSong: (id: string) => void;
  duplicateSong: (id: string) => Song | undefined;
  getSong: (id: string) => Song | undefined;
  replaceAll: (songs: Song[], setlists: Setlist[]) => void;
  addSetlist: (name: string) => Setlist;
  updateSetlist: (id: string, patch: Partial<Setlist>) => void;
  deleteSetlist: (id: string) => void;
}

function makeSong(partial: Partial<Song> = {}): Song {
  const now = Date.now();
  return {
    id: uid(),
    title: 'Untitled Song',
    artist: '',
    bpm: 100,
    timeSig: { num: 4, den: 4 },
    keyRoot: 0,
    keyScale: 'major',
    tags: [],
    notes: '',
    tempoMap: [],
    accents: { 0: 'strong' },
    sound: 'click',
    createdAt: now,
    updatedAt: now,
    lastUsedAt: now,
    ...partial,
  };
}

function seedSongs(): Song[] {
  const now = Date.now();
  return [
    makeSong({
      title: 'Wish You Were Here',
      artist: 'Pink Floyd',
      bpm: 60,
      timeSig: { num: 4, den: 4 },
      keyRoot: 9, // G
      keyScale: 'major',
      tags: ['acoustic', 'intro'],
      notes: 'Intro chord melody.\nEm7 - G - A - G\n\nStrumming: D  DU UDU',
    }),
    makeSong({
      title: 'Take Five',
      artist: 'Paul Desmond',
      bpm: 174,
      timeSig: { num: 5, den: 4 },
      keyRoot: 2, // D
      keyScale: 'minor',
      tags: ['jazz', 'odd-time'],
      notes: 'Head in D minor. Two chords: Dm / Ebm.\nDrums trade after solos.',
    }),
    makeSong({
      title: 'Billie Jean',
      artist: 'Michael Jackson',
      bpm: 117,
      timeSig: { num: 4, den: 4 },
      keyRoot: 8, // F#
      keyScale: 'minor',
      tags: ['pop', 'groove'],
      notes: 'Bassline locked to kick. Practice at 100 first.',
    }),
    makeSong({
      title: 'Warm-up Drill',
      artist: '',
      bpm: 80,
      timeSig: { num: 4, den: 4 },
      keyRoot: 0,
      keyScale: 'major',
      tags: ['practice'],
      notes: 'Speed trainer: start at 80, +5 BPM every 4 bars, target 140.',
      createdAt: now - 1000,
      updatedAt: now - 1000,
      lastUsedAt: now - 1000,
    }),
  ];
}

function seedSetlists(songs: Song[]): Setlist[] {
  return [
    {
      id: uid(),
      name: 'My First Gig',
      songIds: songs.slice(0, 3).map((s) => s.id),
      createdAt: Date.now(),
    },
  ];
}

const seedKey = STORAGE_KEYS.seeded;
const songsFallback = seedSongs();

export const useSongs = create<SongsStore>((set, get) => {
  const songs = loadJSON<Song[]>(STORAGE_KEYS.songs, songsFallback);
  const setlists = loadJSON<Setlist[]>(STORAGE_KEYS.setlists, []);
  const seeded = loadJSON<boolean>(seedKey, false);
  if (!seeded) {
    // fresh install: persist the samples so they behave like user data
    saveJSON(STORAGE_KEYS.songs, songs);
    saveJSON(STORAGE_KEYS.setlists, setlists);
    saveJSON(seedKey, true);
  }
  return {
    songs,
    setlists,
    addSong: (partial) => {
      const song = makeSong(partial);
      set((s) => ({ songs: [song, ...s.songs] }));
      return song;
    },
    updateSong: (id, patch) =>
      set((s) => ({
        songs: s.songs.map((song) =>
          song.id === id ? { ...song, ...patch, updatedAt: Date.now() } : song
        ),
      })),
    deleteSong: (id) =>
      set((s) => ({
        songs: s.songs.filter((song) => song.id !== id),
        setlists: s.setlists.map((sl) => ({
          ...sl,
          songIds: sl.songIds.filter((sid) => sid !== id),
        })),
      })),
    duplicateSong: (id) => {
      const src = get().songs.find((s) => s.id === id);
      if (!src) return undefined;
      const copy: Song = {
        ...src,
        id: uid(),
        title: `${src.title} (copy)`,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        lastUsedAt: Date.now(),
      };
      set((s) => ({ songs: [copy, ...s.songs] }));
      return copy;
    },
    getSong: (id) => get().songs.find((s) => s.id === id),
    replaceAll: (songs, setlists) => set({ songs, setlists }),
    addSetlist: (name) => {
      const sl: Setlist = { id: uid(), name, songIds: [], createdAt: Date.now() };
      set((s) => ({ setlists: [sl, ...s.setlists] }));
      return sl;
    },
    updateSetlist: (id, patch) =>
      set((s) => ({
        setlists: s.setlists.map((sl) => (sl.id === id ? { ...sl, ...patch } : sl)),
      })),
    deleteSetlist: (id) =>
      set((s) => ({ setlists: s.setlists.filter((sl) => sl.id !== id) })),
  };
});

useSongs.subscribe((state) => {
  saveJSON(STORAGE_KEYS.songs, state.songs);
  saveJSON(STORAGE_KEYS.setlists, state.setlists);
});

export { makeSong };
