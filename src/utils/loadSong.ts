import type { Song } from '@/types';
import { useMetronome, normalizeAccents } from '@/store/metronome';
import { useSongs } from '@/store/songs';
import { useAppStatus } from '@/store/app';

/** Load a song's settings into the metronome and mark it as the active song. */
export function loadSongIntoMetronome(song: Song, fromSetlist?: string): void {
  const m = useMetronome.getState();
  m.setBpm(song.bpm);
  m.setTimeSig(song.timeSig.num, song.timeSig.den);
  m.setAccents(normalizeAccents(song.accents, song.timeSig.num));
  m.patch({
    sound: song.sound,
    tempoMap: song.tempoMap,
    tempoMapEnabled: song.tempoMap.length > 0,
    speedTrainer: { ...m.speedTrainer, enabled: false },
  });
  useSongs.getState().updateSong(song.id, { lastUsedAt: Date.now() });
  useAppStatus.getState().setLoadedSong({ id: song.id, name: song.title, fromSetlist });
}
