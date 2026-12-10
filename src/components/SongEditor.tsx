import { useState } from 'react';
import { X, Trash2 } from 'lucide-react';
import type { Song } from '@/types';
import { NOTE_NAMES_SHARP, SCALES, TIME_SIG_PRESETS } from '@/utils/music';
import { TempoMapEditor } from '@/components/TempoMapEditor';
import { Collapsible } from '@/components/Collapsible';

interface Props {
  song: Song;
  onClose: () => void;
  onSave: (s: Song) => void;
  onDelete: () => void;
  onLoadTempoMapSample?: () => void;
}

export function SongEditor({ song, onClose, onSave, onDelete }: Props) {
  const [draft, setDraft] = useState<Song>({ ...song });
  const [tagInput, setTagInput] = useState('');
  const isNew = !song.title;

  const patch = (p: Partial<Song>) => setDraft((d) => ({ ...d, ...p }));

  const addTag = () => {
    const t = tagInput.trim().toLowerCase().replace(/^#/, '');
    if (t && !draft.tags.includes(t)) patch({ tags: [...draft.tags, t] });
    setTagInput('');
  };

  return (
    <div className="fixed inset-0 z-40" role="dialog" aria-label="Song editor">
      <button aria-label="Close editor" className="absolute inset-0 bg-black/70" onClick={onClose} />
      <div className="absolute inset-x-0 bottom-0 top-10 mx-auto flex max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-neutral-700 bg-neutral-900 shadow-2xl sm:top-6 sm:rounded-3xl">
        <div className="flex items-center justify-between border-b border-neutral-800 px-4 py-3">
          <h2 className="text-base font-semibold text-neutral-100">
            {isNew ? 'New song' : 'Edit song'}
          </h2>
          <div className="flex items-center gap-1">
            {!isNew && (
              <button
                type="button"
                aria-label="Delete song"
                onClick={onDelete}
                className="flex h-11 w-11 items-center justify-center rounded-xl text-neutral-400 hover:text-red-400"
              >
                <Trash2 size={18} />
              </button>
            )}
            <button
              type="button"
              aria-label="Close"
              onClick={onClose}
              className="flex h-11 w-11 items-center justify-center rounded-xl text-neutral-400 hover:text-white"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
          <label className="block">
            <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-neutral-500">
              Title
            </span>
            <input
              value={draft.title}
              onChange={(e) => patch({ title: e.target.value })}
              className="input-base"
              placeholder="Song title"
              aria-label="Song title"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-neutral-500">
              Artist (optional)
            </span>
            <input
              value={draft.artist}
              onChange={(e) => patch({ artist: e.target.value })}
              className="input-base"
              placeholder="Artist"
              aria-label="Artist"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-neutral-500">
                Tempo (BPM)
              </span>
              <input
                type="number"
                min={20}
                max={300}
                value={draft.bpm}
                onChange={(e) =>
                  patch({ bpm: Math.max(20, Math.min(300, Number(e.target.value) || 100)) })
                }
                className="input-base tabular"
                aria-label="Tempo"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-neutral-500">
                Time signature
              </span>
              <select
                value={`${draft.timeSig.num}/${draft.timeSig.den}`}
                onChange={(e) => {
                  const [num, den] = e.target.value.split('/').map(Number);
                  patch({ timeSig: { num, den } });
                }}
                className="input-base"
                aria-label="Time signature"
              >
                {TIME_SIG_PRESETS.map((p) => (
                  <option key={p.label} value={`${p.num}/${p.den}`}>{p.label}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-neutral-500">
                Key root
              </span>
              <select
                value={draft.keyRoot}
                onChange={(e) => patch({ keyRoot: Number(e.target.value) })}
                className="input-base"
                aria-label="Key root"
              >
                {NOTE_NAMES_SHARP.map((n, i) => (
                  <option key={n} value={i}>{n}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-neutral-500">
                Scale
              </span>
              <select
                value={draft.keyScale}
                onChange={(e) => patch({ keyScale: e.target.value })}
                className="input-base"
                aria-label="Scale"
              >
                {SCALES.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </label>
          </div>

          <div>
            <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-neutral-500">
              Tags
            </span>
            <div className="flex gap-2">
              <input
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addTag();
                  }
                }}
                className="input-base"
                placeholder="Add tag and press Enter"
                aria-label="Add tag"
              />
              <button type="button" className="btn-secondary" onClick={addTag}>
                Add
              </button>
            </div>
            {draft.tags.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {draft.tags.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => patch({ tags: draft.tags.filter((x) => x !== t) })}
                    aria-label={`Remove tag ${t}`}
                    className="flex items-center gap-1 rounded-full bg-teal-500/10 px-2.5 py-1 text-xs text-teal-300 hover:bg-red-500/20 hover:text-red-300"
                  >
                    #{t} <X size={11} />
                  </button>
                ))}
              </div>
            )}
          </div>

          <Collapsible title="Tempo map" defaultOpen={draft.tempoMap.length > 0}>
            <TempoMapEditor rows={draft.tempoMap} onChange={(rows) => patch({ tempoMap: rows })} />
          </Collapsible>

          <label className="block">
            <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-neutral-500">
              Notes
            </span>
            <textarea
              value={draft.notes}
              onChange={(e) => patch({ notes: e.target.value })}
              className="input-base min-h-[140px] resize-y leading-relaxed"
              placeholder="Chords, lyrics, reminders…"
              aria-label="Song notes"
            />
          </label>
        </div>

        <div className="flex gap-2 border-t border-neutral-800 px-4 py-3">
          <button type="button" className="btn-ghost flex-1" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn-primary flex-1"
            onClick={() => onSave({ ...draft, title: draft.title.trim() || 'Untitled Song' })}
          >
            Save song
          </button>
        </div>
      </div>
    </div>
  );
}
