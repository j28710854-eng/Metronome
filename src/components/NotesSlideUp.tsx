import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useSongs } from '@/store/songs';
import { useAppStatus } from '@/store/app';

interface Props {
  songId: string;
  open: boolean;
  onClose: () => void;
}

export function NotesSlideUp({ songId, open, onClose }: Props) {
  const song = useSongs((s) => s.songs.find((song) => song.id === songId));
  const updateSong = useSongs((s) => s.updateSong);
  const generalText = useAppStatus((s) => s.notesPanelSongId);
  void generalText;
  const [text, setText] = useState('');

  useEffect(() => {
    if (open && song) setText(song.notes);
  }, [open, song]);

  if (!open) return null;

  const save = (value: string) => {
    setText(value);
    updateSong(songId, { notes: value });
  };

  return (
    <div className="fixed inset-0 z-40" role="dialog" aria-label="Song notes">
      <button
        aria-label="Close notes"
        className="absolute inset-0 bg-black/60"
        onClick={onClose}
      />
      <div className="absolute inset-x-0 bottom-0 max-h-[75vh] overflow-y-auto rounded-t-3xl border-t border-neutral-700 bg-neutral-900 p-4 shadow-2xl">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold text-neutral-100">
            Notes — {song?.title ?? ''}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-neutral-400 hover:text-white"
          >
            <X size={20} />
          </button>
        </div>
        <textarea
          value={text}
          onChange={(e) => save(e.target.value)}
          placeholder="Lyrics, chords, reminders…"
          className="input-base min-h-[200px] resize-y leading-relaxed"
          aria-label="Song notes text"
        />
        <p className="mt-2 text-xs text-neutral-500">Saves automatically as you type.</p>
      </div>
    </div>
  );
}
