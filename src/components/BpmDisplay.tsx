import { useEffect, useRef, useState } from 'react';
import { Plus, Minus, Pencil } from 'lucide-react';
import { useMetronome } from '@/store/metronome';
import { clampBpm } from '@/utils/music';

interface Props {
  bpm: number;
  onChange: (bpm: number) => void;
}

export function BpmDisplay({ bpm, onChange }: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editing]);

  const startEdit = () => {
    setDraft(String(Math.round(bpm)));
    setEditing(true);
  };

  const commit = () => {
    const v = Number(draft);
    if (!Number.isNaN(v)) onChange(clampBpm(v));
    setEditing(false);
  };

  return (
    <div className="flex items-center justify-center gap-3 sm:gap-5">
      <button
        type="button"
        aria-label="Decrease tempo"
        onClick={() => onChange(clampBpm(bpm - 1))}
        className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-neutral-700 bg-neutral-900 text-neutral-300 transition-colors hover:border-teal-500 hover:text-teal-300 active:scale-95"
      >
        <Minus size={22} />
      </button>

      {editing ? (
        <input
          ref={inputRef}
          type="number"
          inputMode="numeric"
          min={20}
          max={300}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit();
            if (e.key === 'Escape') setEditing(false);
          }}
          aria-label="Tempo in BPM"
          className="w-44 rounded-2xl border-2 border-teal-500 bg-neutral-900 text-center text-6xl font-bold tabular text-neutral-100 focus:outline-none sm:w-56 sm:text-7xl"
        />
      ) : (
        <button
          type="button"
          onClick={startEdit}
          aria-label={`Tempo ${bpm} BPM. Tap to edit.`}
          className="group relative flex items-baseline justify-center rounded-2xl px-4 py-1 transition-colors hover:bg-neutral-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-400"
        >
          <span className="text-7xl font-bold tabular tracking-tight text-neutral-100 sm:text-8xl">
            {Math.round(bpm)}
          </span>
          <span className="ml-2 text-lg font-medium text-neutral-500">BPM</span>
          <Pencil
            size={16}
            className="absolute -top-1 right-0 text-neutral-600 opacity-0 transition-opacity group-hover:opacity-100"
          />
        </button>
      )}

      <button
        type="button"
        aria-label="Increase tempo"
        onClick={() => onChange(clampBpm(bpm + 1))}
        className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-neutral-700 bg-neutral-900 text-neutral-300 transition-colors hover:border-teal-500 hover:text-teal-300 active:scale-95"
      >
        <Plus size={22} />
      </button>
    </div>
  );
}
