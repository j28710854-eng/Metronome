import { useState } from 'react';
import { Save } from 'lucide-react';
import { useSongs } from '@/store/songs';
import { useMetronome } from '@/store/metronome';
import { useAppStatus } from '@/store/app';

export function SaveToSongButton({ songId }: { songId: string }) {
  const updateSong = useSongs((s) => s.updateSong);
  const getSong = useSongs((s) => s.getSong);
  const setLoadedSong = useAppStatus((s) => s.setLoadedSong);
  const [saved, setSaved] = useState(false);

  const save = () => {
    const song = getSong(songId);
    if (!song) return;
    const m = useMetronome.getState();
    updateSong(songId, {
      bpm: m.bpm,
      timeSig: { ...m.timeSig },
      accents: { ...m.accents },
      sound: m.sound,
      tempoMap: m.tempoMap.map((r) => ({ ...r, timeSig: { ...r.timeSig } })),
      lastUsedAt: Date.now(),
    });
    setLoadedSong({ id: songId, name: song.title });
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  return (
    <button
      type="button"
      onClick={save}
      className={`btn-secondary ${saved ? 'border-teal-500 text-teal-300' : ''}`}
    >
      <Save size={16} /> {saved ? 'Saved!' : 'Save settings to song'}
    </button>
  );
}
