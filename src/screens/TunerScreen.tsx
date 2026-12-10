import { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Play, Square, AlertTriangle } from 'lucide-react';
import { useTuner, type MicStatus } from '@/hooks/useTuner';
import { engine } from '@/audio/engine';
import { useSettings } from '@/store/settings';
import {
  INSTRUMENT_PRESETS, midiToFreq, midiToName,
} from '@/utils/music';

interface Props {
  active: boolean; // true when the tuner tab is visible
}

interface Reading {
  freq: number;
  clarity: number;
}

export function TunerScreen({ active }: Props) {
  const { a4, preferFlats } = useSettings();
  const [reading, setReading] = useState<Reading | null>(null);
  const [smoothCents, setSmoothCents] = useState(0);
  const [presetId, setPresetId] = useState('chromatic');
  const [refPlaying, setRefPlaying] = useState(false);
  const [refNote, setRefNote] = useState(69); // A4
  const smoothRef = useRef(0);

  const onReading = useCallback((r: Reading | null) => setReading(r), []);
  const { status, start, stop } = useTuner(onReading);

  // stop mic when leaving the tab
  useEffect(() => {
    if (!active) stop();
  }, [active, stop]);

  useEffect(() => {
    return () => {
      engine.stopReferenceTone();
    };
  }, []);

  // reset smoothing when detection drops
  useEffect(() => {
    if (!reading) smoothRef.current = 0;
  }, [reading]);

  const preset = INSTRUMENT_PRESETS.find((p) => p.id === presetId) ?? INSTRUMENT_PRESETS[0];

  // nearest note math
  const noteInfo = (() => {
    if (!reading) return null;
    const midiExact = 69 + 12 * Math.log2(reading.freq / a4);
    const midi = Math.round(midiExact);
    const cents = Math.round((midiExact - midi) * 100);
    const freq = midiToFreq(midi, a4);
    return { midiExact, midi, cents, freq, name: midiToName(midi, preferFlats) };
  })();

  // smooth the needle
  useEffect(() => {
    if (!noteInfo) return;
    smoothRef.current = smoothRef.current * 0.6 + noteInfo.cents * 0.4;
    setSmoothCents(Math.max(-50, Math.min(50, smoothRef.current)));
  });

  const nearestString = (() => {
    if (preset.strings.length === 0 || !reading) return null;
    const midiExact = 69 + 12 * Math.log2(reading.freq / a4);
    let best = preset.strings[0];
    let bestDist = Infinity;
    for (const s of preset.strings) {
      const d = Math.abs(s.midi - midiExact);
      if (d < bestDist) {
        bestDist = d;
        best = s;
      }
    }
    return { string: best, cents: Math.round((midiExact - best.midi) * 100) };
  })();

  const inTune = noteInfo && Math.abs(noteInfo.cents) <= 5;
  const close = noteInfo && Math.abs(noteInfo.cents) > 5 && Math.abs(noteInfo.cents) <= 15;

  const toggleRef = () => {
    if (refPlaying) {
      engine.stopReferenceTone();
      setRefPlaying(false);
    } else {
      void engine.resume().then(() => {
        engine.playReferenceTone(midiToFreq(refNote, a4));
        setRefPlaying(true);
      });
    }
  };

  // stop ref tone when leaving tab
  useEffect(() => {
    if (!active && refPlaying) {
      engine.stopReferenceTone();
      setRefPlaying(false);
    }
  }, [active, refPlaying]);

  const needleAngle = (smoothCents / 50) * 60; // ±60 degrees

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-24 pt-4">
      {/* Mic control */}
      <div className="card mb-4 px-4 py-5 text-center">
        {status === 'idle' && (
          <>
            <p className="mb-4 text-sm text-neutral-400">
              Play a note and BeatKeeper will show you the pitch.
            </p>
            <button type="button" className="btn-primary mx-auto" onClick={() => void start()}>
              <Mic size={18} /> Start tuning
            </button>
          </>
        )}
        {status === 'requesting' && <p className="text-sm text-neutral-400">Waiting for microphone…</p>}
        {status === 'running' && (
          <button type="button" className="btn-secondary mx-auto" onClick={stop}>
            <MicOff size={16} /> Stop microphone
          </button>
        )}
        {status === 'denied' && (
          <div className="text-left">
            <div className="mb-2 flex items-center gap-2 text-amber-400">
              <AlertTriangle size={18} />
              <span className="font-semibold">Microphone blocked</span>
            </div>
            <p className="text-sm text-neutral-400">
              BeatKeeper needs microphone access to hear your instrument. Allow the microphone in
              your browser settings (tap the lock icon in the address bar), then try again.
            </p>
            <button type="button" className="btn-secondary mt-3" onClick={() => void start()}>
              <Mic size={16} /> Try again
            </button>
          </div>
        )}
        {status === 'unsupported' && (
          <p className="text-sm text-neutral-400">
            This browser doesn&apos;t support microphone input. Try Chrome or Safari.
          </p>
        )}
        {status === 'error' && (
          <p className="text-sm text-red-400">Couldn&apos;t start the microphone. Please try again.</p>
        )}
      </div>

      {/* Gauge */}
      <div className="card mb-4 px-4 py-6" aria-live="polite">
        {noteInfo ? (
          <>
            <div className="text-center">
              <span
                className={`inline-block rounded-full px-3 py-1 text-xs font-bold uppercase tracking-widest ${
                  inTune
                    ? 'bg-green-500/20 text-green-400'
                    : close
                      ? 'bg-amber-500/20 text-amber-400'
                      : 'bg-red-500/20 text-red-400'
                }`}
              >
                {inTune ? 'In tune' : close ? 'Close' : 'Off pitch'}
              </span>
            </div>
            <div className="mt-2 text-center">
              <span className="text-6xl font-bold text-neutral-100 sm:text-7xl">
                {noteInfo.name.replace(/(\d+)$/, '')}
              </span>
              <span className="ml-2 text-2xl text-neutral-500">
                {noteInfo.name.match(/\d+$/)?.[0]}
              </span>
            </div>
            <p className="mt-1 text-center text-sm tabular text-neutral-400">
              {reading?.freq.toFixed(1)} Hz · target {noteInfo.freq.toFixed(1)} Hz
            </p>

            {/* needle gauge */}
            <div className="relative mx-auto mt-4 h-40 w-64 sm:w-80" role="img" aria-label={`Tuning needle: ${smoothCents} cents`}>
              <svg viewBox="0 0 200 110" className="w-full">
                <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke="currentColor" className="text-neutral-800" strokeWidth="10" strokeLinecap="round" />
                <path d="M 45 100 A 55 55 0 0 1 155 100" fill="none" stroke="currentColor" className="text-green-600/40" strokeWidth="10" strokeLinecap="round" />
                {[...Array(9)].map((_, i) => {
                  const angle = Math.PI + (i / 8) * Math.PI;
                  const x1 = 100 + Math.cos(angle) * 66;
                  const y1 = 100 + Math.sin(angle) * 66;
                  const x2 = 100 + Math.cos(angle) * 74;
                  const y2 = 100 + Math.sin(angle) * 74;
                  return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="currentColor" className="text-neutral-600" strokeWidth="2" />;
                })}
                <line
                  x1="100"
                  y1="100"
                  x2={100 + Math.cos(Math.PI + ((needleAngle + 90) / 180) * Math.PI) * 82}
                  y2={100 + Math.sin(Math.PI + ((needleAngle + 90) / 180) * Math.PI) * 82}
                  stroke="currentColor"
                  className={`transition-transform ${inTune ? 'text-green-400' : close ? 'text-amber-400' : 'text-red-400'}`}
                  strokeWidth="4"
                  strokeLinecap="round"
                  style={{
                    transform: `rotate(${needleAngle}deg)`,
                    transformOrigin: '100px 100px',
                    transition: 'transform 0.1s linear',
                  }}
                />
                <circle cx="100" cy="100" r="6" className="fill-neutral-400" />
              </svg>
              <div className="flex justify-between px-2 text-xs tabular text-neutral-500">
                <span>-50¢</span>
                <span>0</span>
                <span>+50¢</span>
              </div>
            </div>
          </>
        ) : (
          <div className="py-6 text-center text-neutral-500">
            {status === 'running' ? 'Listening… play a note.' : 'Start the microphone to tune.'}
          </div>
        )}

        {/* nearest string */}
        {nearestString && (
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {preset.strings.map((s) => {
              const isNearest = s.midi === nearestString.string.midi;
              const strCents = nearestString.string.midi === s.midi ? nearestString.cents : null;
              return (
                <button
                  key={s.label + s.midi}
                  type="button"
                  onClick={() => {
                    setRefNote(s.midi);
                    if (refPlaying) {
                      engine.playReferenceTone(midiToFreq(s.midi, a4));
                    } else {
                      void engine.resume().then(() => {
                        engine.playReferenceTone(midiToFreq(s.midi, a4), 0.4);
                        setRefPlaying(true);
                        // auto-stop after 2.5s if user tapped a string
                        setTimeout(() => {
                          engine.stopReferenceTone();
                          setRefPlaying(false);
                        }, 2500);
                      });
                    }
                  }}
                  className={`min-h-[44px] min-w-[52px] rounded-xl border px-3 text-sm font-semibold ${
                    isNearest
                      ? (strCents !== null && Math.abs(strCents) <= 5
                        ? 'border-green-500 bg-green-500/20 text-green-300'
                        : strCents !== null && Math.abs(strCents) <= 15
                          ? 'border-amber-500 bg-amber-500/20 text-amber-300'
                          : 'border-red-500 bg-red-500/20 text-red-300')
                      : 'border-neutral-700 bg-neutral-900 text-neutral-400'
                  }`}
                  aria-label={`Play reference tone for ${s.label}`}
                >
                  {s.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* settings */}
      <div className="card mb-4 space-y-4 px-4 py-4">
        <div>
          <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-neutral-500">
            Instrument preset
          </label>
          <select
            value={presetId}
            onChange={(e) => setPresetId(e.target.value)}
            className="input-base"
            aria-label="Instrument preset"
          >
            {INSTRUMENT_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-3">
          <label className="flex-1 text-xs font-medium uppercase tracking-wide text-neutral-500">
            Reference A4: <span className="tabular text-neutral-200">{a4} Hz</span>
            <input
              type="range"
              min={410}
              max={480}
              value={a4}
              onChange={(e) => useSettings.getState().patch({ a4: Number(e.target.value) })}
              className="mt-1"
              aria-label="Reference pitch A4"
            />
          </label>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => useSettings.getState().patch({ preferFlats: false })}
            aria-pressed={!preferFlats}
            className={`min-h-[44px] flex-1 rounded-xl border text-sm font-medium ${
              !preferFlats ? 'border-teal-500 bg-teal-500/15 text-teal-300' : 'border-neutral-700 bg-neutral-900 text-neutral-300'
            }`}
          >
            Sharps
          </button>
          <button
            type="button"
            onClick={() => useSettings.getState().patch({ preferFlats: true })}
            aria-pressed={preferFlats}
            className={`min-h-[44px] flex-1 rounded-xl border text-sm font-medium ${
              preferFlats ? 'border-teal-500 bg-teal-500/15 text-teal-300' : 'border-neutral-700 bg-neutral-900 text-neutral-300'
            }`}
          >
            Flats
          </button>
        </div>
      </div>

      {/* reference tone */}
      <div className="card px-4 py-4">
        <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-neutral-200">
          <Play size={15} /> Reference tone
        </h3>
        <p className="mb-3 text-xs text-neutral-500">Tap a note to play a sustained tone and tune by ear.</p>
        <div className="flex flex-wrap gap-1.5">
          {[...Array(12)].map((_, i) => {
            const midi = 60 + i; // C4..B4
            const active = refPlaying && refNote === midi;
            return (
              <button
                key={midi}
                type="button"
                onClick={() => {
                  setRefNote(midi);
                  void engine.resume().then(() => {
                    engine.playReferenceTone(midiToFreq(midi, a4));
                    setRefPlaying(true);
                  });
                }}
                aria-label={`Play ${midiToName(midi, preferFlats)}`}
                className={`min-h-[44px] min-w-[44px] flex-1 rounded-xl border text-sm font-semibold ${
                  active
                    ? 'border-teal-500 bg-teal-500/20 text-teal-300'
                    : 'border-neutral-700 bg-neutral-900 text-neutral-300 hover:border-neutral-500'
                }`}
              >
                {midiToName(midi, preferFlats).replace(/\d+/, '')}
              </button>
            );
          })}
        </div>
        {refPlaying && (
          <button type="button" className="btn-secondary mt-3 w-full" onClick={toggleRef}>
            <Square size={15} /> Stop tone
          </button>
        )}
      </div>
    </div>
  );
}

export type { MicStatus };
