import { useEffect, useRef } from 'react';
import type { BeatEvent } from '@/audio/metronome';
import { engine } from '@/audio/engine';

export interface VisualBeatState {
  activeBeat: number; // beat index currently sounding (-1 = none)
  activeSub: number;
  barNumber: number;
  sectionIndex: number;
  countIn: boolean;
  lastEventTime: number;
  beatKind: 'accent' | 'sub';
}

/**
 * Subscribes to engine beat events and drives a rAF loop that exposes the
 * visually-active beat synced to audio time. Uses refs + callback so the
 * UI animates without re-rendering the whole tree every beat.
 */
export function useVisualBeat(
  onBeat: (state: VisualBeatState) => void,
  playing: boolean
): void {
  const cbRef = useRef(onBeat);
  cbRef.current = onBeat;

  useEffect(() => {
    if (!playing) {
      cbRef.current({
        activeBeat: -1,
        activeSub: -1,
        barNumber: 0,
        sectionIndex: -1,
        countIn: false,
        lastEventTime: 0,
        beatKind: 'accent',
      });
      return;
    }

    let raf = 0;
    let lastEmitted = '';
    let pending: BeatEvent | null = null;

    const listener = (e: BeatEvent) => {
      pending = e;
    };
    engine.onVisualBeat = listener;

    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (!pending) return;
      const now = getAudioTime();
      if (now !== null && pending.time > now + 0.005) return; // not yet due
      const key = `${pending.time}`;
      if (key !== lastEmitted) {
        lastEmitted = key;
        cbRef.current({
          activeBeat: pending.kind === 'accent' ? pending.beatIndex : -1,
          activeSub: pending.kind === 'sub' ? pending.subIndex : -1,
          barNumber: pending.barNumber,
          sectionIndex: pending.sectionIndex,
          countIn: pending.sectionIndex === -2,
          lastEventTime: pending.time,
          beatKind: pending.kind,
        });
      }
      if (now !== null && pending.time <= now) pending = null;
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      engine.onVisualBeat = null;
    };
  }, [playing]);
}

function getAudioTime(): number | null {
  // the engine owns the AudioContext; reach it for sync-correct visuals
  const ctx = (engine as unknown as { ctx: AudioContext | null }).ctx;
  return ctx ? ctx.currentTime : null;
}
