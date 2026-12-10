import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Play, Square, Volume2, VolumeX, Gauge, ListMusic, Repeat, Repeat1,
  Flag, StickyNote, Save, Vibrate, Zap, ZapOff, Radio, SkipBack, SkipForward,
} from 'lucide-react';
import { engine } from '@/audio/engine';
import { useMetronome } from '@/store/metronome';
import { useAppStatus } from '@/store/app';
import { useVisualBeat, type VisualBeatState } from '@/hooks/useVisualBeat';
import { useWakeLock } from '@/hooks/useWakeLock';
import {
  TIME_SIG_PRESETS, SUBDIVISIONS, clampBpm, nextAccent, accentLabel,
} from '@/utils/music';
import { BpmDisplay } from '@/components/BpmDisplay';
import { Collapsible } from '@/components/Collapsible';
import { SoundPicker } from '@/components/SoundPicker';
import { TempoMapEditor, totalBarsOf } from '@/components/TempoMapEditor';
import { SaveToSongButton } from '@/components/SaveToSongButton';
import { NotesSlideUp } from '@/components/NotesSlideUp';
import { useSongs } from '@/store/songs';
import { loadSongIntoMetronome } from '@/utils/loadSong';
import type { Song, Subdivision } from '@/types';

const ACCENT_STYLES: Record<string, { on: string; flash: string; dot: string }> = {
  strong: {
    on: 'bg-red-500 border-red-400 text-white shadow-red-500/40',
    flash: 'bg-red-400 border-red-300',
    dot: 'bg-red-500',
  },
  medium: {
    on: 'bg-amber-500 border-amber-400 text-neutral-950 shadow-amber-500/40',
    flash: 'bg-amber-400 border-amber-300',
    dot: 'bg-amber-500',
  },
  normal: {
    on: 'bg-teal-500 border-teal-400 text-neutral-950 shadow-teal-500/40',
    flash: 'bg-teal-400 border-teal-300',
    dot: 'bg-teal-500',
  },
  muted: {
    on: 'bg-neutral-800 border-neutral-700 text-neutral-600',
    flash: 'bg-neutral-800 border-neutral-700',
    dot: 'bg-neutral-700',
  },
};

export function MetronomeScreen() {
  const m = useMetronome();
  const loadedSong = useAppStatus((s) => s.loadedSong);
  const setLoadedSong = useAppStatus((s) => s.setLoadedSong);
  const [playing, setPlaying] = useState(false);
  const [beat, setBeat] = useState<VisualBeatState>({
    activeBeat: -1, activeSub: -1, barNumber: 0, sectionIndex: -1,
    countIn: false, lastEventTime: 0, beatKind: 'accent',
  });
  const [showTempoMap, setShowTempoMap] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const flashOverlayRef = useRef<HTMLDivElement>(null);
  const [tapTimes, setTapTimes] = useState<number[]>([]);

  useWakeLock(playing && m.keepAwake);

  const onVisual = useCallback((s: VisualBeatState) => {
    setBeat(s);
    // full-screen flash mode
    if (s.activeBeat === 0 && s.beatKind === 'accent') {
      const el = flashOverlayRef.current;
      if (el) {
        el.style.opacity = '1';
        setTimeout(() => {
          el.style.opacity = '0';
        }, 60);
      }
    }
  }, []);

  useVisualBeat(onVisual, playing);

  useEffect(() => {
    engine.onStateChange = setPlaying;
    // returning to this tab while playing: re-sync the button state
    setPlaying(engine.isPlaying());
    return () => {
      engine.onStateChange = null;
    };
  }, []);

  const startStop = useCallback(() => {
    void engine.resume().then(() => engine.toggle());
  }, []);

  // keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        startStop();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        m.setBpm(m.bpm + (e.shiftKey ? 10 : 1));
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        m.setBpm(m.bpm - (e.shiftKey ? 10 : 1));
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [m, startStop]);

  const num = m.timeSig.num;

  const tapTempo = () => {
    const now = performance.now();
    setTapTimes((prev) => {
      let times = prev.filter((t) => now - t < 2000);
      times = [...times, now].slice(-8);
      if (times.length >= 2) {
        const intervals: number[] = [];
        for (let i = 1; i < times.length; i++) intervals.push(times[i] - times[i - 1]);
        const avg = intervals.reduce((a, b) => a + b, 0) / intervals.length;
        const bpm = Math.round(60000 / avg);
        if (bpm >= 20 && bpm <= 300) m.setBpm(bpm);
      }
      return times;
    });
  };

  // setlist neighbours for the loaded song
  const activeSetlist = useMemo(() => {
    if (!loadedSong?.fromSetlist) return null;
    return useSongs.getState().setlists.find((sl) => sl.name === loadedSong.fromSetlist) ?? null;
  }, [loadedSong]);
  const stepSong = (dir: -1 | 1) => {
    if (!activeSetlist) return;
    const { songs } = useSongs.getState();
    const list = activeSetlist.songIds
      .map((id) => songs.find((s) => s.id === id))
      .filter(Boolean) as Song[];
    if (list.length === 0) return;
    const cur = list.findIndex((s) => s.id === loadedSong?.id);
    const next = cur === -1 ? (dir === 1 ? 0 : list.length - 1) : (cur + dir + list.length) % list.length;
    loadSongIntoMetronome(list[next], activeSetlist.name);
  };

  const usingMap = m.tempoMapEnabled && m.tempoMap.length > 0;

  const mapProgress = useMemo(() => {
    if (!usingMap) return null;
    const total = totalBarsOf(m.tempoMap);
    const bar = beat.barNumber;
    return { bar, total };
  }, [usingMap, m.tempoMap, beat.barNumber]);

  const beatKindFor = (i: number): 'accent' | 'sub' =>
    beat.beatKind === 'sub' && beat.activeSub >= 0 ? 'sub' : 'accent';

  const activeIsSub = beat.activeBeat === -1 && beat.activeSub >= 0;

  return (
    <div className="relative mx-auto w-full max-w-2xl px-4 pb-24 pt-4">
      {/* flash overlay */}
      {m.flashMode && (
        <div
          ref={flashOverlayRef}
          aria-hidden
          className="pointer-events-none fixed inset-0 z-50 bg-white opacity-0 transition-opacity duration-100"
        />
      )}

      {/* loaded song banner */}
      {loadedSong && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-teal-500/40 bg-teal-500/10 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2">
            <Radio size={16} className="shrink-0 text-teal-400" />
            <span className="truncate text-sm font-medium text-teal-200">
              Loaded: {loadedSong.name}
              {loadedSong.fromSetlist && (
                <span className="ml-1 text-teal-400/70">· from {loadedSong.fromSetlist}</span>
              )}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {activeSetlist && (
              <>
                <button
                  type="button"
                  aria-label="Previous song in setlist"
                  onClick={() => stepSong(-1)}
                  className="flex h-[40px] w-[40px] items-center justify-center rounded-xl border border-teal-500/40 text-teal-300 hover:bg-teal-500/10"
                >
                  <SkipBack size={16} />
                </button>
                <button
                  type="button"
                  aria-label="Next song in setlist"
                  onClick={() => stepSong(1)}
                  className="flex h-[40px] w-[40px] items-center justify-center rounded-xl border border-teal-500/40 text-teal-300 hover:bg-teal-500/10"
                >
                  <SkipForward size={16} />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={startStop}
              className="flex min-h-[40px] items-center gap-2 rounded-xl bg-teal-500 px-4 text-sm font-semibold text-neutral-950 hover:bg-teal-400"
            >
              {playing ? <Square size={14} /> : <Play size={14} />}
              {playing ? 'Stop' : 'Play'}
            </button>
            <button
              type="button"
              aria-label="Open notes for loaded song"
              onClick={() => setNotesOpen(true)}
              className="flex h-[40px] w-[40px] items-center justify-center rounded-xl border border-teal-500/40 text-teal-300 hover:bg-teal-500/10"
            >
              <StickyNote size={16} />
            </button>
            <button
              type="button"
              aria-label="Dismiss loaded song"
              onClick={() => setLoadedSong(null)}
              className="flex h-[40px] w-[40px] items-center justify-center rounded-xl text-neutral-400 hover:text-neutral-200"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Beat indicators */}
      <div className="card mb-4 px-3 py-4">
        <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
          {Array.from({ length: num }, (_, i) => {
            const state = m.accents[i] ?? 'normal';
            const isActive = beat.activeBeat === i;
            const style = ACCENT_STYLES[state];
            return (
              <button
                key={i}
                type="button"
                aria-label={`Beat ${i + 1}: ${accentLabel(state)}. Tap to change.`}
                onClick={() => m.cycleAccent(i)}
                className={`h-11 w-11 rounded-full border-2 transition-all duration-75 sm:h-12 sm:w-12 ${
                  isActive ? `${style.flash} scale-110 shadow-lg animate-beat-pop` : style.on
                } flex items-center justify-center text-sm font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-300`}
              >
                {i + 1}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-center text-xs text-neutral-500">
          Tap a beat to cycle: strong → medium → normal → silent
        </p>
        {usingMap && mapProgress && (
          <div className="mt-3">
            <div className="flex justify-between text-xs tabular text-neutral-400">
              <span>
                Section {(beat.sectionIndex >= 0 ? beat.sectionIndex : 0) + 1}/{m.tempoMap.length}
                {playing && <> · Bar {Math.max(1, mapProgress.bar)} of {mapProgress.total}</>}
              </span>
              <span>{m.tempoMap[beat.sectionIndex]?.bpm ? `${m.tempoMap[beat.sectionIndex].bpm} BPM` : ''}</span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-neutral-800">
              <div
                className="h-full rounded-full bg-teal-500 transition-all duration-200"
                style={{
                  width: `${Math.min(100, (Math.max(1, mapProgress.bar) / Math.max(1, mapProgress.total)) * 100)}%`,
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* BPM + transport */}
      <div className="card mb-4 px-4 py-6">
        <BpmDisplay bpm={m.bpm} onChange={(v) => m.setBpm(v)} />

        <button
          type="button"
          onClick={startStop}
          aria-pressed={playing}
          aria-label={playing ? 'Stop metronome' : 'Start metronome'}
          className={`mt-6 flex min-h-[64px] w-full items-center justify-center gap-3 rounded-2xl text-lg font-bold transition-all active:scale-[0.98] ${
            playing
              ? 'bg-red-500 text-white shadow-lg shadow-red-500/30 hover:bg-red-400'
              : 'bg-teal-500 text-neutral-950 shadow-lg shadow-teal-500/30 hover:bg-teal-400'
          }`}
        >
          {playing ? <Square size={22} /> : <Play size={22} />}
          {playing ? 'STOP' : 'START'}
        </button>
        {playing && beat.countIn && (
          <p className="mt-2 text-center text-sm font-medium text-amber-400">
            Count-in…
          </p>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <button type="button" onClick={tapTempo} className="btn-secondary">
            <Gauge size={16} /> Tap tempo
          </button>
          <button
            type="button"
            onClick={() => m.patch({ flashMode: !m.flashMode })}
            aria-pressed={m.flashMode}
            className={`btn-secondary ${m.flashMode ? 'border-teal-500 text-teal-300' : ''}`}
          >
            {m.flashMode ? <Zap size={16} /> : <ZapOff size={16} />} Flash
          </button>
          <button
            type="button"
            onClick={() => m.patch({ vibration: !m.vibration })}
            aria-pressed={m.vibration}
            className={`btn-secondary ${m.vibration ? 'border-teal-500 text-teal-300' : ''}`}
          >
            <Vibrate size={16} /> Vibrate
          </button>
          {loadedSong && (
            <SaveToSongButton songId={loadedSong.id} />
          )}
        </div>
      </div>

      {/* Volume */}
      <div className="card mb-4 px-4 py-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => m.patch({ muted: !m.muted })}
            aria-label={m.muted ? 'Unmute' : 'Mute'}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-neutral-700 text-neutral-300 hover:text-teal-300"
          >
            {m.muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(m.masterVolume * 100)}
            onChange={(e) => {
              const v = Number(e.target.value) / 100;
              m.patch({ masterVolume: v, muted: false });
              engine.setMasterVolume(v);
            }}
            aria-label="Master volume"
          />
          <span className="w-10 text-right text-sm tabular text-neutral-400">
            {Math.round(m.masterVolume * 100)}
          </span>
        </div>
      </div>

      {/* Time signature + subdivision */}
      <div className="card mb-4 space-y-4 px-4 py-4">
        <div>
          <div className="mb-1 text-xs font-medium uppercase tracking-wide text-neutral-500">
            Time signature
          </div>
          <div className="flex flex-wrap gap-1.5">
            {TIME_SIG_PRESETS.map((p) => {
              const active = m.timeSig.num === p.num && m.timeSig.den === p.den;
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => m.setTimeSig(p.num, p.den)}
                  aria-pressed={active}
                  className={`min-h-[44px] min-w-[52px] rounded-xl border px-3 text-sm font-semibold transition-colors ${
                    active
                      ? 'border-teal-500 bg-teal-500/15 text-teal-300'
                      : 'border-neutral-700 bg-neutral-900 text-neutral-300 hover:border-neutral-500'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
            <div className="flex min-h-[44px] items-center gap-1">
              <input
                type="number"
                min={1}
                max={16}
                aria-label="Custom numerator"
                value={m.timeSig.num}
                onChange={(e) => {
                  const v = Math.max(1, Math.min(16, Number(e.target.value) || 1));
                  m.setTimeSig(v, m.timeSig.den);
                }}
                className="h-[44px] w-14 rounded-xl border border-neutral-700 bg-neutral-900 text-center tabular text-neutral-100 focus:border-teal-500 focus:outline-none"
              />
              <span className="text-neutral-500">/</span>
              <select
                aria-label="Denominator"
                value={m.timeSig.den}
                onChange={(e) => m.setTimeSig(m.timeSig.num, Number(e.target.value))}
                className="h-[44px] w-16 rounded-xl border border-neutral-700 bg-neutral-900 text-center tabular text-neutral-100 focus:border-teal-500 focus:outline-none"
              >
                {[2, 4, 8, 16].map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div>
          <div className="mb-1 text-xs font-medium uppercase tracking-wide text-neutral-500">
            Subdivision
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SUBDIVISIONS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => m.patch({ subdivision: s.id as Subdivision })}
                aria-pressed={m.subdivision === s.id}
                className={`min-h-[44px] rounded-xl border px-3 text-sm font-medium transition-colors ${
                  m.subdivision === s.id
                    ? 'border-teal-500 bg-teal-500/15 text-teal-300'
                    : 'border-neutral-700 bg-neutral-900 text-neutral-300 hover:border-neutral-500'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
          {m.subdivision !== 'off' && (
            <div className="mt-3 flex items-center gap-3">
              <span className="text-xs text-neutral-500">Sub volume</span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(m.subdivisionVolume * 100)}
                onChange={(e) => m.patch({ subdivisionVolume: Number(e.target.value) / 100 })}
                aria-label="Subdivision volume"
              />
            </div>
          )}
        </div>

        <SoundPicker value={m.sound} onChange={(s) => m.patch({ sound: s })} />
      </div>

      {/* Tempo map */}
      <div className="mb-4">
        <Collapsible
          title="Tempo Map"
          icon={<ListMusic size={16} />}
          defaultOpen={showTempoMap}
          badge={m.tempoMap.length > 0 ? `${m.tempoMap.length} sections` : undefined}
        >
          <div className="space-y-3">
            <label className="flex cursor-pointer items-center justify-between rounded-xl bg-neutral-800/60 px-3 py-2">
              <span className="text-sm font-medium text-neutral-200">Use tempo map</span>
              <input
                type="checkbox"
                checked={m.tempoMapEnabled}
                onChange={(e) => m.patch({ tempoMapEnabled: e.target.checked })}
                className="h-5 w-5 accent-teal-500"
              />
            </label>

            <TempoMapEditor rows={m.tempoMap} onChange={(rows) => m.setTempoMap(rows)} />

            {m.tempoMap.length > 0 && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    m.patch({
                      tempoMapOptions: {
                        ...m.tempoMapOptions,
                        loopMode:
                          m.tempoMapOptions.loopMode === 'all' ? 'off' : 'all',
                      },
                    })
                  }
                  aria-pressed={m.tempoMapOptions.loopMode === 'all'}
                  className={`btn-secondary ${m.tempoMapOptions.loopMode === 'all' ? 'border-teal-500 text-teal-300' : ''}`}
                >
                  <Repeat size={15} /> Loop all
                </button>
                <button
                  type="button"
                  onClick={() =>
                    m.patch({
                      tempoMapOptions: {
                        ...m.tempoMapOptions,
                        loopMode:
                          m.tempoMapOptions.loopMode === 'range' ? 'off' : 'range',
                      },
                    })
                  }
                  aria-pressed={m.tempoMapOptions.loopMode === 'range'}
                  className={`btn-secondary ${m.tempoMapOptions.loopMode === 'range' ? 'border-teal-500 text-teal-300' : ''}`}
                >
                  <Repeat1 size={15} /> Loop range
                </button>
                <select
                  aria-label="At end of map"
                  value={m.tempoMapOptions.onEnd}
                  onChange={(e) =>
                    m.patch({
                      tempoMapOptions: {
                        ...m.tempoMapOptions,
                        onEnd: e.target.value as 'stop' | 'lastTempo',
                      },
                    })
                  }
                  className="min-h-[44px] rounded-xl border border-neutral-700 bg-neutral-900 px-3 text-sm text-neutral-200"
                >
                  <option value="stop">Stop at end</option>
                  <option value="lastTempo">Continue at last tempo</option>
                </select>
              </div>
            )}

            {m.tempoMapOptions.loopMode === 'range' && m.tempoMap.length > 1 && (
              <div className="flex flex-wrap items-center gap-2 text-sm text-neutral-300">
                <label className="flex items-center gap-1">
                  From
                  <select
                    aria-label="Loop start row"
                    value={m.tempoMapOptions.loopStartRow}
                    onChange={(e) =>
                      m.patch({
                        tempoMapOptions: { ...m.tempoMapOptions, loopStartRow: Number(e.target.value) },
                      })
                    }
                    className="h-10 rounded-lg border border-neutral-700 bg-neutral-900 px-2"
                  >
                    {m.tempoMap.map((r, i) => (
                      <option key={r.id} value={i}>{i + 1}</option>
                    ))}
                  </select>
                </label>
                <label className="flex items-center gap-1">
                  to
                  <select
                    aria-label="Loop end row"
                    value={m.tempoMapOptions.loopEndRow}
                    onChange={(e) =>
                      m.patch({
                        tempoMapOptions: { ...m.tempoMapOptions, loopEndRow: Number(e.target.value) },
                      })
                    }
                    className="h-10 rounded-lg border border-neutral-700 bg-neutral-900 px-2"
                  >
                    {m.tempoMap.map((r, i) => (
                      <option key={r.id} value={i}>{i + 1}</option>
                    ))}
                  </select>
                </label>
              </div>
            )}
          </div>
        </Collapsible>
      </div>

      {/* Count-in + speed trainer */}
      <div className="mb-4 grid gap-4 sm:grid-cols-2">
        <Collapsible title="Count-in" icon={<Flag size={15} />}>
          <div className="space-y-3">
            <label className="flex cursor-pointer items-center justify-between">
              <span className="text-sm text-neutral-200">Enable count-in</span>
              <input
                type="checkbox"
                checked={m.countIn.enabled}
                onChange={(e) => m.patch({ countIn: { ...m.countIn, enabled: e.target.checked } })}
                className="h-5 w-5 accent-teal-500"
              />
            </label>
            <div className="flex gap-2">
              {[1, 2].map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => m.patch({ countIn: { ...m.countIn, bars: b } })}
                  className={`min-h-[44px] flex-1 rounded-xl border text-sm font-medium ${
                    m.countIn.bars === b
                      ? 'border-teal-500 bg-teal-500/15 text-teal-300'
                      : 'border-neutral-700 bg-neutral-900 text-neutral-300'
                  }`}
                >
                  {b} bar{b > 1 ? 's' : ''}
                </button>
              ))}
            </div>
          </div>
        </Collapsible>

        <Collapsible title="Speed trainer" icon={<Gauge size={15} />}>
          <div className="space-y-3">
            <label className="flex cursor-pointer items-center justify-between">
              <span className="text-sm text-neutral-200">Enable trainer</span>
              <input
                type="checkbox"
                checked={m.speedTrainer.enabled}
                onChange={(e) =>
                  m.patch({ speedTrainer: { ...m.speedTrainer, enabled: e.target.checked } })
                }
                className="h-5 w-5 accent-teal-500"
              />
            </label>
            <div className="grid grid-cols-3 gap-2">
              <label className="text-center text-xs text-neutral-400">
                + BPM
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={m.speedTrainer.stepBpm}
                  onChange={(e) =>
                    m.patch({
                      speedTrainer: {
                        ...m.speedTrainer,
                        stepBpm: Math.max(1, Math.min(20, Number(e.target.value) || 1)),
                      },
                    })
                  }
                  className="input-base mt-1 text-center"
                />
              </label>
              <label className="text-center text-xs text-neutral-400">
                Every bars
                <input
                  type="number"
                  min={1}
                  max={16}
                  value={m.speedTrainer.everyBars}
                  onChange={(e) =>
                    m.patch({
                      speedTrainer: {
                        ...m.speedTrainer,
                        everyBars: Math.max(1, Math.min(16, Number(e.target.value) || 1)),
                      },
                    })
                  }
                  className="input-base mt-1 text-center"
                />
              </label>
              <label className="text-center text-xs text-neutral-400">
                Target
                <input
                  type="number"
                  min={20}
                  max={300}
                  value={m.speedTrainer.targetBpm}
                  onChange={(e) =>
                    m.patch({
                      speedTrainer: {
                        ...m.speedTrainer,
                        targetBpm: clampBpm(Number(e.target.value) || 100),
                      },
                    })
                  }
                  className="input-base mt-1 text-center"
                />
              </label>
            </div>
          </div>
        </Collapsible>
      </div>

      {/* Notes slide-up */}
      {loadedSong && (
        <NotesSlideUp
          songId={loadedSong.id}
          open={notesOpen}
          onClose={() => setNotesOpen(false)}
        />
      )}
    </div>
  );
}
