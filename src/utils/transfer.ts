import type { Song, Setlist } from '@/types';
import { uid } from '@/utils/music';

function download(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeName(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'song';
}

export function exportSong(song: Song): void {
  download(`beatkeeper-song-${safeName(song.title)}.json`, { type: 'beatkeeper-song', song });
}

export function exportAll(songs: Song[], setlists: Setlist[]): void {
  download('beatkeeper-backup.json', {
    type: 'beatkeeper-backup',
    version: 1,
    songs,
    setlists,
  });
}

export function importData(
  data: unknown,
  replaceAll: (songs: Song[], setlists: Setlist[]) => void,
  addSong: (s?: Partial<Song>) => Song,
  addSetlist: (name: string) => Setlist,
  updateSetlist: (id: string, patch: Partial<Setlist>) => void
): string {
  if (typeof data !== 'object' || data === null) throw new Error('bad data');
  const d = data as Record<string, unknown>;

  if (d.type === 'beatkeeper-backup' && Array.isArray(d.songs)) {
    const songs = (d.songs as Song[]).map((s) => ({ ...s, id: s.id || uid() }));
    const setlists = (Array.isArray(d.setlists) ? (d.setlists as Setlist[]) : []).map((sl) => ({
      ...sl,
      id: sl.id || uid(),
    }));
    replaceAll(songs, setlists);
    return `Restored ${songs.length} songs and ${setlists.length} setlists.`;
  }

  if (d.type === 'beatkeeper-song' && d.song) {
    const song = d.song as Song;
    const { id: _omit, ...rest } = song;
    void _omit;
    addSong(rest);
    return `Imported "${song.title || 'Untitled Song'}".`;
  }

  throw new Error('unrecognized file');
}
