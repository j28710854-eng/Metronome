import { useState } from 'react';
import { X, Sun, Moon, Trash2, Vibrate, MonitorUp } from 'lucide-react';
import { useSettings } from '@/store/settings';
import { useMetronome } from '@/store/metronome';
import { SoundPicker } from '@/components/SoundPicker';
import { clearAllData } from '@/utils/storage';

interface Props {
  open: boolean;
  onClose: () => void;
}

export function SettingsSheet({ open, onClose }: Props) {
  const settings = useSettings();
  const m = useMetronome();
  const [confirmClear, setConfirmClear] = useState(false);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-label="Settings">
      <button aria-label="Close settings" className="absolute inset-0 bg-black/70" onClick={onClose} />
      <div className="absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-3xl border-t border-neutral-700 bg-neutral-900 p-4 shadow-2xl sm:inset-x-auto sm:bottom-auto sm:top-1/2 sm:left-1/2 sm:w-[440px] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl sm:border">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-neutral-100">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-neutral-400 hover:text-white"
          >
            <X size={20} />
          </button>
        </div>

        <div className="space-y-5">
          {/* theme */}
          <div>
            <div className="mb-1 text-xs font-medium uppercase tracking-wide text-neutral-500">Theme</div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => settings.patch({ theme: 'dark' })}
                aria-pressed={settings.theme === 'dark'}
                className={`btn-secondary flex-1 ${settings.theme === 'dark' ? 'border-teal-500 text-teal-300' : ''}`}
              >
                <Moon size={15} /> Dark
              </button>
              <button
                type="button"
                onClick={() => settings.patch({ theme: 'light' })}
                aria-pressed={settings.theme === 'light'}
                className={`btn-secondary flex-1 ${settings.theme === 'light' ? 'border-teal-500 text-teal-300' : ''}`}
              >
                <Sun size={15} /> Light
              </button>
            </div>
          </div>

          <SoundPicker
            value={m.sound}
            onChange={(s) => {
              m.patch({ sound: s });
              settings.patch({ sound: s });
            }}
          />

          {/* A4 */}
          <label className="block text-xs font-medium uppercase tracking-wide text-neutral-500">
            Reference pitch A4: <span className="tabular text-neutral-200">{settings.a4} Hz</span>
            <input
              type="range"
              min={410}
              max={480}
              value={settings.a4}
              onChange={(e) => settings.patch({ a4: Number(e.target.value) })}
              className="mt-2"
              aria-label="Reference pitch A4"
            />
          </label>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => settings.patch({ preferFlats: !settings.preferFlats })}
              aria-pressed={settings.preferFlats}
              className={`btn-secondary flex-1 ${settings.preferFlats ? 'border-teal-500 text-teal-300' : ''}`}
            >
              {settings.preferFlats ? 'Flats (A♭)' : 'Sharps (A#)'}
            </button>
            <button
              type="button"
              onClick={() => settings.patch({ largeText: !settings.largeText })}
              aria-pressed={settings.largeText}
              className={`btn-secondary flex-1 ${settings.largeText ? 'border-teal-500 text-teal-300' : ''}`}
            >
              <MonitorUp size={15} /> Large text
            </button>
          </div>

          <div className="space-y-2">
            <label className="flex cursor-pointer items-center justify-between rounded-xl bg-neutral-800/60 px-3 py-2">
              <span className="flex items-center gap-2 text-sm text-neutral-200">
                <Vibrate size={15} /> Vibrate on beat
              </span>
              <input
                type="checkbox"
                checked={m.vibration}
                onChange={(e) => m.patch({ vibration: e.target.checked })}
                className="h-5 w-5 accent-teal-500"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between rounded-xl bg-neutral-800/60 px-3 py-2">
              <span className="text-sm text-neutral-200">Keep screen awake while playing</span>
              <input
                type="checkbox"
                checked={m.keepAwake}
                onChange={(e) => m.patch({ keepAwake: e.target.checked })}
                className="h-5 w-5 accent-teal-500"
              />
            </label>
          </div>

          {/* clear data */}
          <div className="rounded-xl border border-red-500/30 bg-red-500/5 p-3">
            <p className="mb-2 text-sm text-neutral-300">
              Clear all data — songs, setlists, notes and settings.
            </p>
            {confirmClear ? (
              <div className="flex gap-2">
                <button
                  type="button"
                  className="btn-secondary flex-1 !border-red-500 !text-red-300"
                  onClick={() => {
                    clearAllData();
                    location.reload();
                  }}
                >
                  Yes, delete everything
                </button>
                <button type="button" className="btn-ghost flex-1" onClick={() => setConfirmClear(false)}>
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="btn-secondary w-full !border-red-500/50 !text-red-300"
                onClick={() => setConfirmClear(true)}
              >
                <Trash2 size={15} /> Clear all data
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
