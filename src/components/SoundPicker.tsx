import type { ClickSoundId } from '@/types';
import { engine } from '@/audio/engine';
import { Play } from 'lucide-react';

const SOUNDS: { id: ClickSoundId; label: string }[] = [
  { id: 'click', label: 'Click' },
  { id: 'wood', label: 'Wood block' },
  { id: 'beep', label: 'Beep' },
  { id: 'cowbell', label: 'Cowbell' },
  { id: 'hihat', label: 'Hi-hat' },
];

interface Props {
  value: ClickSoundId;
  onChange: (s: ClickSoundId) => void;
}

export function SoundPicker({ value, onChange }: Props) {
  return (
    <div>
      <div className="mb-1 text-xs font-medium uppercase tracking-wide text-neutral-500">
        Click sound
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {SOUNDS.map((s) => (
          <div key={s.id} className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onChange(s.id)}
              aria-pressed={value === s.id}
              className={`min-h-[44px] flex-1 rounded-xl border px-3 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-400 ${
                value === s.id
                  ? 'border-teal-500 bg-teal-500/15 text-teal-300'
                  : 'border-neutral-700 bg-neutral-900 text-neutral-300 hover:border-neutral-500'
              }`}
            >
              {s.label}
            </button>
            <button
              type="button"
              aria-label={`Preview ${s.label} sound`}
              onClick={() => void engine.preview(s.id)}
              className="flex h-[44px] w-[44px] items-center justify-center rounded-xl border border-neutral-700 bg-neutral-900 text-neutral-400 hover:text-teal-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-400"
            >
              <Play size={14} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
