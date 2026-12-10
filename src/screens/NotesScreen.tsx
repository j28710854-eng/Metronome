import { useMemo, useState } from 'react';
import { Search, StickyNote, FileText } from 'lucide-react';
import { useSongs } from '@/store/songs';
import { useGeneralNotes } from '@/store/app';
import { useSettings } from '@/store/settings';
import { keyName } from '@/utils/music';

export function NotesScreen() {
  const songs = useSongs((s) => s.songs);
  const updateSong = useSongs((s) => s.updateSong);
  const generalText = useGeneralNotes((s) => s.text);
  const setGeneralText = useGeneralNotes((s) => s.setText);
  const largeText = useSettings((s) => s.largeText);
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);

  const withNotes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return songs
      .filter((s) => {
        if (!q) return true;
        return (
          s.notes.toLowerCase().includes(q) ||
          s.title.toLowerCase().includes(q) ||
          s.artist.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [songs, query]);

  const textClass = largeText ? 'text-lg leading-relaxed' : 'text-sm leading-relaxed';

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-24 pt-4">
      <div className="relative mb-4">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search all notes…"
          aria-label="Search notes"
          className="input-base pl-9"
        />
      </div>

      {/* General notes */}
      <div className="card mb-4 p-4">
        <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-neutral-200">
          <FileText size={16} /> General notes
        </h2>
        <textarea
          value={generalText}
          onChange={(e) => setGeneralText(e.target.value)}
          placeholder="Anything not tied to a specific song…"
          aria-label="General notes"
          className={`input-base min-h-[140px] resize-y ${textClass}`}
        />
        <p className="mt-2 text-xs text-neutral-500">Saves automatically as you type.</p>
      </div>

      {/* Per-song notes */}
      <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-neutral-200">
        <StickyNote size={16} /> Song notes
      </h2>
      {withNotes.length === 0 ? (
        <div className="card px-4 py-8 text-center text-sm text-neutral-400">
          {query ? 'No notes match your search.' : 'Add songs in the Song List to keep notes on them.'}
        </div>
      ) : (
        <div className="space-y-2">
          {withNotes.map((song) => {
            const open = openId === song.id;
            const preview = song.notes.trim().split('\n')[0] || '';
            return (
              <div key={song.id} className="card overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenId(open ? null : song.id)}
                  aria-expanded={open}
                  className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-400"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-neutral-100">
                      {song.title || 'Untitled'}
                    </span>
                    <span className={`block truncate text-neutral-500 ${textClass}`}>
                      {preview || 'No notes yet'}
                    </span>
                  </span>
                  <span className="shrink-0 rounded-full bg-neutral-800 px-2 py-0.5 text-xs text-neutral-400">
                    {keyName(song.keyRoot, song.keyScale, false)} · {song.bpm}
                  </span>
                </button>
                {open && (
                  <div className="border-t border-neutral-800 px-4 py-3">
                    <textarea
                      value={song.notes}
                      onChange={(e) => updateSong(song.id, { notes: e.target.value })}
                      placeholder="Lyrics, chords, reminders…"
                      aria-label={`Notes for ${song.title}`}
                      className={`input-base min-h-[160px] resize-y ${textClass}`}
                    />
                    <p className="mt-2 text-xs text-neutral-500">Saves automatically as you type.</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
