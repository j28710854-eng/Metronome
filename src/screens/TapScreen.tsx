import { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw, ArrowRight, Save, MousePointerClick } from 'lucide-react';
import { useMetronome } from '@/store/metronome';
import { useSongs } from '@/store/songs';
import { STORAGE_KEYS, loadJSON, saveJSON } from '@/utils/storage';

interface Stats {
  taps: number[]; // timestamps
  total: number;
  mode: 'bpm' | 'counter';
  minBpm: number | null;
  maxBpm: number | null;
  startedAt: number | null;
}

interface PersistedStats {
  total: number;
  minBpm: number | null;
  maxBpm: number | null;
}

const EMPTY: Stats = { taps: [], total: 0, mode: 'bpm', minBpm: null, maxBpm: null, startedAt: null };

export function TapScreen() {
  const [stats, setStats] = useState<Stats>(() => {
    const persisted = loadJSON<PersistedStats | null>(STORAGE_KEYS.tapStats, null);
    return persisted ? { ...EMPTY, ...persisted, taps: [] } : EMPTY;
  });
  const [liveBpm, setLiveBpm] = useState<number | null>(null);
  const [resetAfter, setResetAfter] = useState(2); // seconds
  const [showSaveSong, setShowSaveSong] = useState(false);
  const [sentMsg, setSentMsg] = useState(false);
  const lastTapRef = useRef<number>(0);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    saveJSON(STORAGE_KEYS.tapStats, {
      total: stats.total,
      minBpm: stats.minBpm,
      maxBpm: stats.maxBpm,
    });
  }, [stats.total, stats.minBpm, stats.maxBpm]);

  const registerTap = useCallback(() => {
    const now = performance.now();
    setStats((prev) => {
      // smart reset after inactivity
      const gap = now - lastTapRef.current;
      const taps = gap > resetAfter * 1000 ? [now] : [...prev.taps, now].slice(-16);
      lastTapRef.current = now;

      const total = prev.total + 1;
      let minBpm = prev.minBpm;
      let maxBpm = prev.maxBpm;
      let live: number | null = null;

      if (prev.mode === 'bpm' && taps.length >= 2) {
        const intervals: number[] = [];
        for (let i = 1; i < taps.length; i++) intervals.push(taps[i] - taps[i - 1]);
        // average of recent taps
        const recent = intervals.slice(-7);
        const avg = recent.reduce((a, b) => a + b, 0) / recent.length;
        live = Math.round(60000 / avg);
        if (live >= 20 && live <= 400) {
          minBpm = minBpm === null ? live : Math.min(minBpm, live);
          maxBpm = maxBpm === null ? live : Math.max(maxBpm, live);
        } else {
          live = null;
        }
      }
      setLiveBpm(live);

      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
      resetTimerRef.current = setTimeout(() => setLiveBpm(null), resetAfter * 1000);

      return { ...prev, taps, total, minBpm, maxBpm, startedAt: prev.startedAt ?? Date.now() };
    });
  }, [resetAfter]);

  // spacebar support
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        registerTap();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [registerTap]);

  const reset = () => {
    setStats({ ...EMPTY, mode: stats.mode });
    setLiveBpm(null);
  };

  const avgBpm = (() => {
    if (stats.taps.length < 2) return null;
    const intervals: number[] = [];
    for (let i = 1; i < stats.taps.length; i++) intervals.push(stats.taps[i] - stats.taps[i - 1]);
    const avg = intervals.reduce((a, b) => a + b, 0) / intervals.length;
    return Math.round(60000 / avg);
  })();

  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    if (!stats.startedAt) return;
    const t = setInterval(
      () => setElapsedSeconds(Math.round((Date.now() - stats.startedAt!) / 1000)),
      1000
    );
    return () => clearInterval(t);
  }, [stats.startedAt]);

  const sendToMetronome = () => {
    if (!liveBpm && !avgBpm) return;
    useMetronome.getState().setBpm(liveBpm ?? avgBpm!);
    setSentMsg(true);
    setTimeout(() => setSentMsg(false), 1500);
  };

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-24 pt-4">
      {/* mode */}
      <div className="mb-4 flex justify-center gap-2">
        {(['bpm', 'counter'] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            onClick={() => setStats((s) => ({ ...s, mode }))}
            aria-pressed={stats.mode === mode}
            className={`min-h-[44px] flex-1 rounded-xl border px-4 text-sm font-semibold ${
              stats.mode === mode
                ? 'border-teal-500 bg-teal-500/15 text-teal-300'
                : 'border-neutral-700 bg-neutral-900 text-neutral-300'
            }`}
          >
            {mode === 'bpm' ? 'Tap tempo / counter' : 'Counter'}
          </button>
        ))}
      </div>

      {/* huge tap area */}
      <button
        type="button"
        onClick={registerTap}
        aria-label="Tap here to count beats"
        className="card flex min-h-[280px] w-full flex-col items-center justify-center gap-3 p-6 text-center transition-transform active:scale-[0.99] focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-400"
      >
        {stats.mode === 'bpm' ? (
          <>
            <span className="text-7xl font-bold tabular text-neutral-100 sm:text-8xl">
              {liveBpm ?? '—'}
            </span>
            <span className="text-sm font-medium uppercase tracking-widest text-neutral-500">
              {liveBpm ? 'BPM' : 'Tap to measure tempo'}
            </span>
            <MousePointerClick size={20} className="text-neutral-600" />
          </>
        ) : (
          <>
            <span className="text-8xl font-bold tabular text-neutral-100">{stats.total}</span>
            <span className="text-sm font-medium uppercase tracking-widest text-neutral-500">taps</span>
          </>
        )}
      </button>

      {/* counter +/- controls */}
      {stats.mode === 'counter' && (
        <div className="mt-3 flex justify-center gap-3">
          <button
            type="button"
            aria-label="Decrement count"
            onClick={() => setStats((s) => ({ ...s, total: Math.max(0, s.total - 1) }))}
            className="btn-secondary h-12 w-16 !px-0 text-xl"
          >
            −
          </button>
          <button
            type="button"
            aria-label="Increment count"
            onClick={() => setStats((s) => ({ ...s, total: s.total + 1 }))}
            className="btn-secondary h-12 w-16 !px-0 text-xl"
          >
            +
          </button>
        </div>
      )}

      {/* stats grid */}
      {stats.mode === 'bpm' && (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatCard label="Recent BPM" value={avgBpm !== null ? String(avgBpm) : '—'} />
          <StatCard label="Total taps" value={String(stats.total)} />
          <StatCard
            label="Elapsed"
            value={`${Math.floor(elapsedSeconds / 60)}:${String(elapsedSeconds % 60).padStart(2, '0')}`}
          />
          <StatCard
            label="Min BPM"
            value={stats.minBpm !== null ? String(stats.minBpm) : '—'}
          />
          <StatCard
            label="Max BPM"
            value={stats.maxBpm !== null ? String(stats.maxBpm) : '—'}
          />
        </div>
      )}

      {/* actions */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" className="btn-secondary" onClick={reset}>
          <RotateCcw size={16} /> Reset
        </button>
        {stats.mode === 'bpm' && (
          <>
            <button
              type="button"
              className="btn-secondary"
              onClick={sendToMetronome}
              disabled={!liveBpm && !avgBpm}
            >
              <ArrowRight size={16} /> {sentMsg ? 'Sent!' : 'Send to metronome'}
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setShowSaveSong(true)}
              disabled={!liveBpm && !avgBpm}
            >
              <Save size={16} /> Save to song
            </button>
          </>
        )}
        <label className="ml-auto flex items-center gap-2 text-sm text-neutral-400">
          Reset after
          <select
            value={resetAfter}
            onChange={(e) => setResetAfter(Number(e.target.value))}
            aria-label="Inactivity reset"
            className="h-10 rounded-lg border border-neutral-700 bg-neutral-900 px-2 text-neutral-200"
          >
            {[1, 2, 3, 5, 10].map((s) => (
              <option key={s} value={s}>{s}s</option>
            ))}
          </select>
        </label>
      </div>

      {showSaveSong && (
        <SaveToSongModal
          bpm={liveBpm ?? avgBpm!}
          onClose={() => setShowSaveSong(false)}
        />
      )}
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="card px-3 py-3 text-center">
      <p className="text-2xl font-bold tabular text-neutral-100">{value}</p>
      <p className="mt-0.5 text-xs uppercase tracking-wide text-neutral-500">{label}</p>
    </div>
  );
}

function SaveToSongModal({ bpm, onClose }: { bpm: number; onClose: () => void }) {
  const songs = useSongs((s) => s.songs);
  const addSong = useSongs((s) => s.addSong);
  const updateSong = useSongs((s) => s.updateSong);
  const [selected, setSelected] = useState('');

  return (
    <div className="fixed inset-0 z-40" role="dialog" aria-label="Save tempo to song">
      <button aria-label="Close" className="absolute inset-0 bg-black/70" onClick={onClose} />
      <div className="absolute inset-x-4 top-1/2 mx-auto max-w-md -translate-y-1/2 rounded-2xl border border-neutral-700 bg-neutral-900 p-4 shadow-2xl">
        <h2 className="mb-3 text-base font-semibold text-neutral-100">
          Save {bpm} BPM to a song
        </h2>
        <select
          value={selected}
          onChange={(e) => setSelected(e.target.value)}
          className="input-base mb-3"
          aria-label="Choose song"
        >
          <option value="">Choose a song…</option>
          {songs.map((s) => (
            <option key={s.id} value={s.id}>{s.title}</option>
          ))}
        </select>
        <div className="flex gap-2">
          <button
            type="button"
            className="btn-secondary flex-1"
            onClick={() => {
              if (selected) updateSong(selected, { bpm });
              onClose();
            }}
          >
            Save
          </button>
          <button
            type="button"
            className="btn-primary flex-1"
            onClick={() => {
              addSong({ title: `New Song @ ${bpm} BPM`, bpm });
              onClose();
            }}
          >
            New song
          </button>
        </div>
      </div>
    </div>
  );
}
