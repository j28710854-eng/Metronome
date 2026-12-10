import type {
  AccentState,
  ClickSoundId,
  MetronomeState,
  Subdivision,
  TempoMapRow,
} from '@/types';
import { beatDuration, subdivisionPerBeat } from '@/utils/music';

/*
 * METRONOME SCHEDULING ENGINE
 *
 * We use the classic "lookahead scheduler" pattern (Chris Wilson, "A Tale of
 * Two Clocks"). Two clocks are involved:
 *
 *  - performance.now(): JS/wall clock, drives the setInterval timer.
 *  - AudioContext.currentTime: the audio hardware clock, drives actual sound.
 *
 * A timer fires every SCHEDULE_INTERVAL_MS (25ms). On each tick we compute all
 * beats whose audio-time falls within the next LOOKAHEAD_MS (100ms) window and
 * schedule oscillator events for them at exact AudioContext times. Audio
 * precision therefore depends only on the audio clock, not on timer jitter, so
 * timing never drifts even if the tab is busy or throttled.
 *
 * The state for scheduling is immutable-per-schedule: each beat is scheduled
 * with the tempo/time-signature/subdivision/accent values that were current at
 * that moment. A tempo-map change simply replaces the "current section" and
 * the next scheduled beats pick it up seamlessly (the next beat time is always
 * derived by adding the exact beat duration of the *current* section to the
 * previously scheduled beat time, so there is never a gap or overlap).
 *
 * The scheduler is fully engine-internal: React subscribes to visual updates
 * via callbacks, never the other way around, so no re-render can affect audio
 * timing.
 */

const SCHEDULE_INTERVAL_MS = 25;
const LOOKAHEAD_MS = 100;

export interface BeatEvent {
  kind: 'accent' | 'sub';
  beatIndex: number; // beat within bar (0-based) for accents
  subIndex: number; // subdivision index within beat
  time: number; // AudioContext time
  barNumber: number; // absolute bar (1-based) in the current playing context
  sectionIndex: number; // active tempo-map row (-1 when not using a map)
  trainerApplied: boolean;
}

export interface EngineSnapshot {
  playing: boolean;
  bpm: number;
  timeSigNum: number;
  barNumber: number;
  beatIndex: number;
  sectionIndex: number;
  countIn: boolean;
}

type BeatListener = (e: BeatEvent) => void;

export interface EngineSource {
  // pulled live from the store at schedule time
  get: () => MetronomeState;
  // called on the audio thread's schedule loop for visual sync
  onBeat?: BeatListener;
}

// Per-accent click voices
const ACCENT_GAIN: Record<AccentState, number> = {
  strong: 1.0,
  medium: 0.7,
  normal: 0.45,
  muted: 0,
};

const SUB_GAIN = 0.55;

export class MetronomeEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private source: EngineSource;

  // scheduling state
  private nextBeatTime = 0; // AudioContext time of next beat
  private currentBeat = 0; // beat index in bar (0-based)
  private barNumber = 1; // 1-based bar count in current section context
  private sectionIndex = 0; // active tempo-map row
  private sectionStartBar = 1; // absolute bar where section started
  private sectionBeatsElapsed = 0; // beats elapsed in section (for bar calc across time sigs)
  private absoluteBeatIndex = 0; // total beats since start (for trainer)
  private trainerLastBars = 0;
  private playing = false;
  private inCountIn = false;
  private countInBeatsDone = 0;
  private countInTotal = 0;
  private mapBeatCursor = 0; // beats played within current section
  private mapLoopQueue: number[] | null = null;

  // listener for UI (rAF loop reads from engine instead of re-rendering per beat)
  onVisualBeat: BeatListener | null = null;
  onStateChange: ((playing: boolean) => void) | null = null;
  onMapEnd: (() => void) | null = null;

  constructor(source: EngineSource) {
    this.source = source;
  }

  private ensureCtx(): AudioContext {
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
      this.applyVolume();
    }
    return this.ctx;
  }

  private applyVolume(): void {
    if (!this.master) return;
    const s = this.source.get();
    this.master.gain.value = s.muted ? 0 : s.masterVolume;
  }

  /** Must be called from a user gesture (tap) to satisfy autoplay policies. */
  async resume(): Promise<void> {
    const ctx = this.ensureCtx();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    this.applyVolume();
  }

  /** Preview a click sound (e.g. choosing sound in settings). */
  async preview(sound: ClickSoundId): Promise<void> {
    await this.resume();
    const ctx = this.ensureCtx();
    this.scheduleClick(ctx.currentTime + 0.02, sound, 'strong', 0, 1);
  }

  isPlaying(): boolean {
    return this.playing;
  }

  getSnapshot(): EngineSnapshot {
    const s = this.source.get();
    return {
      playing: this.playing,
      bpm: this.currentBpm(),
      timeSigNum: s.tempoMapEnabled && s.tempoMap.length > 0
        ? s.tempoMap[Math.min(this.sectionIndex, s.tempoMap.length - 1)]?.timeSig.num ?? s.timeSig.num
        : s.timeSig.num,
      barNumber: this.barNumber,
      beatIndex: this.currentBeat,
      sectionIndex: this.sectionIndex,
      countIn: this.inCountIn,
    };
  }

  private currentBpm(): number {
    const s = this.source.get();
    if (s.tempoMapEnabled && s.tempoMap.length > 0) {
      const row = s.tempoMap[Math.min(this.sectionIndex, s.tempoMap.length - 1)];
      if (row) {
        // gradual ramp: interpolate toward next row's tempo across the section
        if (row.ramp) {
          const next = s.tempoMap[this.sectionIndex + 1] ?? s.tempoMap[0];
          if (next && row.bars > 1) {
            const progress = Math.min(1, this.mapBeatCursor / Math.max(1, this.sectionBeatsTotal()));
            const a = row.bpm;
            const b = next.bpm;
            return a + (b - a) * progress;
          }
        }
        return row.bpm;
      }
    }
    return s.bpm;
  }

  private sectionBeatsTotal(): number {
    const s = this.source.get();
    const row = s.tempoMap[Math.min(this.sectionIndex, s.tempoMap.length - 1)];
    if (!row) return 1;
    return row.bars * row.timeSig.num;
  }

  start(): void {
    if (this.playing) return;
    const ctx = this.ensureCtx();
    this.applyVolume();
    const s = this.source.get();

    this.playing = true;
    this.currentBeat = 0;
    this.barNumber = 1;
    this.sectionIndex = 0;
    this.sectionStartBar = 1;
    this.mapBeatCursor = 0;
    this.absoluteBeatIndex = 0;
    this.trainerLastBars = 0;
    this.inCountIn = s.countIn.enabled;
    this.countInBeatsDone = 0;
    this.countInTotal = s.countIn.enabled ? s.countIn.bars * s.timeSig.num : 0;

    // Start on the next 50ms boundary for a tiny settle delay
    this.nextBeatTime = ctx.currentTime + 0.1;

    // pre-compute loop row list
    this.mapLoopQueue = null;
    if (s.tempoMapEnabled && s.tempoMap.length > 0 && s.tempoMapOptions.loopMode === 'range') {
      const a = Math.min(s.tempoMapOptions.loopStartRow, s.tempoMapOptions.loopEndRow);
      const b = Math.max(s.tempoMapOptions.loopStartRow, s.tempoMapOptions.loopEndRow);
      const rows: number[] = [];
      for (let i = a; i <= b && i < s.tempoMap.length; i++) rows.push(i);
      if (rows.length > 0) {
        this.sectionIndex = rows[0];
        this.sectionStartBar = 1;
        this.mapLoopQueue = rows;
      }
    }

    this.tick(); // schedule first beats immediately
    this.timer = setInterval(() => this.tick(), SCHEDULE_INTERVAL_MS);
    this.onStateChange?.(true);
  }

  stop(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (!this.playing) return;
    this.playing = false;
    this.inCountIn = false;
    this.onStateChange?.(false);
  }

  toggle(): void {
    if (this.playing) this.stop();
    else void this.start();
  }

  /** Clean up audio resources (e.g. on unmount). */
  dispose(): void {
    this.stop();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.master = null;
    }
  }

  // ------------------------------------------------------------------
  // Scheduler core
  // ------------------------------------------------------------------

  private tick(): void {
    if (!this.ctx || !this.playing) return;
    const horizon = this.ctx.currentTime + LOOKAHEAD_MS / 1000;

    // Keep scheduling beats while the next one falls inside the lookahead window.
    let guard = 0;
    while (this.nextBeatTime < horizon && guard++ < 512) {
      this.scheduleNextBeat();
    }
  }

  /**
   * Schedule the next single beat (and its subdivisions) then advance the
   * beat/bar/section cursors. All timing is derived from AudioContext time.
   */
  private scheduleNextBeat(): void {
    const ctx = this.ctx!;
    const s = this.source.get();
    const usingMap = s.tempoMapEnabled && s.tempoMap.length > 0;
    const row: TempoMapRow | undefined = usingMap
      ? s.tempoMap[Math.min(this.sectionIndex, s.tempoMap.length - 1)]
      : undefined;

    const num = row ? row.timeSig.num : s.timeSig.num;
    const den = row ? row.timeSig.den : s.timeSig.den;
    const bpm = this.currentBpm();

    if (this.inCountIn) {
      this.scheduleCountInBeat(ctx, s, num, den, bpm);
      return;
    }

    const beatDur = beatDuration(bpm, { num, den });
    const accents = s.accents;
    const accentState: AccentState = accents[this.currentBeat] ?? 'normal';
    const gain = ACCENT_GAIN[accentState];
    const beatStart = this.nextBeatTime;

    if (gain > 0) {
      this.scheduleClick(beatStart, s.sound, accentState, this.currentBeat, this.barNumber);
    }
    // visual event even for muted beats so the indicator stays in sync
    this.emitVisual({
      kind: 'accent',
      beatIndex: this.currentBeat,
      subIndex: 0,
      time: beatStart,
      barNumber: this.barNumber,
      sectionIndex: usingMap ? this.sectionIndex : -1,
      trainerApplied: false,
    });

    // --- subdivisions within this beat ---
    this.scheduleSubdivisions(ctx, s, beatStart, beatDur, this.currentBeat, this.barNumber);

    // vibration on downbeat
    if (s.vibration && 'vibrate' in navigator && this.currentBeat === 0 && accentState !== 'muted') {
      try {
        navigator.vibrate(Math.max(10, Math.round(beatDur * 250)));
      } catch {
        /* unsupported */
      }
    }

    // --- speed trainer ---
    let trainerApplied = false;
    if (!usingMap && s.speedTrainer.enabled && !this.inCountIn) {
      const barsPerStep = Math.max(1, s.speedTrainer.everyBars);
      const beatsPerBar = num;
      const barJustFinished = this.currentBeat === num - 1;
      if (barJustFinished) {
        const completedBars = this.barNumber; // bar that is about to complete
        if (completedBars % barsPerStep === 0) {
          const nextBpm = Math.min(s.speedTrainer.targetBpm, bpm + s.speedTrainer.stepBpm);
          if (nextBpm > bpm) {
            s.speedTrainer; // keep reference
            // update via store-less local mutation: engine asks store callback
            this.trainerBpmUpdate?.(nextBpm);
            trainerApplied = true;
          }
        }
      }
      void beatsPerBar;
      void this.trainerLastBars;
    }

    // --- advance cursors ---
    this.nextBeatTime += beatDur;
    this.absoluteBeatIndex++;
    this.currentBeat++;
    if (this.currentBeat >= num) {
      this.currentBeat = 0;
      this.barNumber++;
      this.mapBeatCursor += num;
      if (usingMap) {
        const sectionBeats = row!.bars * num;
        if (this.mapBeatCursor >= sectionBeats) {
          this.advanceSection(s, usingMap);
        }
      }
    }

    void trainerApplied;
  }

  trainerBpmUpdate: ((bpm: number) => void) | null = null;

  private scheduleCountInBeat(
    ctx: AudioContext,
    s: MetronomeState,
    num: number,
    den: number,
    bpm: number
  ): void {
    const beatDur = beatDuration(bpm, { num, den });
    const beatIdx = this.countInBeatsDone % num;
    const state: AccentState = beatIdx === 0 ? 'strong' : 'normal';
    this.scheduleClick(this.nextBeatTime, s.sound, state, beatIdx, 0, true);
    this.emitVisual({
      kind: 'accent',
      beatIndex: beatIdx,
      subIndex: 0,
      time: this.nextBeatTime,
      barNumber: 0, // 0 = count-in marker for UI
      sectionIndex: -2,
      trainerApplied: false,
    });
    this.nextBeatTime += beatDur;
    this.countInBeatsDone++;
    if (this.countInBeatsDone >= this.countInTotal) {
      this.inCountIn = false;
      this.currentBeat = 0;
      this.barNumber = 1;
      this.sectionIndex = 0;
      this.sectionStartBar = 1;
      this.mapBeatCursor = 0;
      this.absoluteBeatIndex = 0;
      this.mapLoopQueue = null;
      if (s.tempoMapEnabled && s.tempoMap.length > 0 && s.tempoMapOptions.loopMode === 'range') {
        const a = Math.min(s.tempoMapOptions.loopStartRow, s.tempoMapOptions.loopEndRow);
        const b = Math.max(s.tempoMapOptions.loopStartRow, s.tempoMapOptions.loopEndRow);
        const rows: number[] = [];
        for (let i = a; i <= b && i < s.tempoMap.length; i++) rows.push(i);
        if (rows.length > 0) {
          this.sectionIndex = rows[0];
          this.mapLoopQueue = rows;
        }
      }
    }
  }

  private advanceSection(s: MetronomeState, usingMap: boolean): void {
    if (!usingMap) return;
    let nextIdx = this.sectionIndex + 1;

    if (this.mapLoopQueue && this.mapLoopQueue.length > 0) {
      const pos = this.mapLoopQueue.indexOf(this.sectionIndex);
      if (pos >= 0 && pos < this.mapLoopQueue.length - 1) {
        nextIdx = this.mapLoopQueue[pos + 1];
      } else if (s.tempoMapOptions.loopMode === 'range' || s.tempoMapOptions.loopMode === 'all') {
        nextIdx = this.mapLoopQueue[0];
      } else {
        nextIdx = -1; // end
      }
    } else if (s.tempoMapOptions.loopMode === 'all') {
      if (nextIdx >= s.tempoMap.length) nextIdx = 0;
    }

    if (nextIdx < 0 || nextIdx >= s.tempoMap.length) {
      // map ended
      if (s.tempoMapOptions.onEnd === 'stop') {
        // stop at end of last bar: schedule stop right after this bar
        // We stop immediately after the last scheduled beat of this bar.
        // Slight simplification: stop now (last beat already scheduled).
        this.stop();
        this.onMapEnd?.();
        return;
      }
      // continue at last tempo without map
      s.tempoMapEnabled = false; // NOTE: caller should reflect in store if desired
      this.onMapEnd?.();
      return;
    }

    this.sectionIndex = nextIdx;
    this.mapBeatCursor = 0;
  }

  private scheduleSubdivisions(
    ctx: AudioContext,
    s: MetronomeState,
    beatStart: number,
    beatDur: number,
    beatIndex: number,
    barNumber: number
  ): void {
    const sub = s.subdivision;
    if (sub === 'off' || sub === 'quarter') return;
    const vol = s.subdivisionVolume;
    if (vol <= 0.001) return;

    if (sub === 'swing') {
      // swing eighths: offbeat lands at 2/3 of the beat
      const t = beatStart + beatDur * (2 / 3);
      this.scheduleClick(t, s.sound, 'normal', beatIndex, barNumber, false, SUB_GAIN * vol * 1.6);
      this.emitVisual({
        kind: 'sub', beatIndex, subIndex: 1, time: t,
        barNumber, sectionIndex: -1, trainerApplied: false,
      });
      return;
    }

    const perBeat = subdivisionPerBeat(sub);
    for (let i = 1; i < perBeat; i++) {
      const t = beatStart + (beatDur * i) / perBeat;
      this.scheduleClick(t, s.sound, 'normal', beatIndex, barNumber, false, SUB_GAIN * vol * 1.6);
      this.emitVisual({
        kind: 'sub', beatIndex, subIndex: i, time: t,
        barNumber, sectionIndex: -1, trainerApplied: false,
      });
    }
  }

  private emitVisual(e: BeatEvent): void {
    this.onVisualBeat?.(e);
  }

  // ------------------------------------------------------------------
  // Sound synthesis
  // ------------------------------------------------------------------

  /**
   * Schedule one click at an exact AudioContext time using oscillators /
   * noise. No audio files needed. `customGain` overrides accent gain.
   */
  private scheduleClick(
    time: number,
    sound: ClickSoundId,
    accent: AccentState,
    beatIndex: number,
    barNumber: number,
    isCountIn = false,
    customGain?: number
  ): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const base = customGain !== undefined ? customGain : ACCENT_GAIN[accent];
    if (base <= 0) return;

    const out = ctx.createGain();
    out.gain.value = base;
    out.connect(this.master);

    switch (sound) {
      case 'click': {
        // short filtered tick: high sine blip + tiny noise
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        const f = accent === 'strong' ? 1800 : accent === 'medium' ? 1500 : 1200;
        osc.frequency.value = isCountIn ? 2100 : f;
        const g = ctx.createGain();
        g.gain.setValueAtTime(1, time);
        g.gain.exponentialRampToValueAtTime(0.001, time + 0.045);
        osc.connect(g).connect(out);
        osc.start(time);
        osc.stop(time + 0.06);
        break;
      }
      case 'wood': {
        // wood block: resonant band-passed pulse
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = accent === 'strong' ? 1050 : 850;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 950;
        bp.Q.value = 6;
        const g = ctx.createGain();
        g.gain.setValueAtTime(1, time);
        g.gain.exponentialRampToValueAtTime(0.001, time + 0.08);
        osc.connect(bp).connect(g).connect(out);
        osc.start(time);
        osc.stop(time + 0.1);
        break;
      }
      case 'beep': {
        const osc = ctx.createOscillator();
        osc.type = 'square';
        osc.frequency.value = accent === 'strong' ? 1400 : 1000;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 2600;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.6, time);
        g.gain.setValueAtTime(0.6, time + 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, time + 0.07);
        osc.connect(lp).connect(g).connect(out);
        osc.start(time);
        osc.stop(time + 0.09);
        break;
      }
      case 'cowbell': {
        // classic 808 cowbell: two detuned squares
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.8, time);
        g.gain.exponentialRampToValueAtTime(0.001, time + 0.12);
        [560, 845].forEach((f) => {
          const osc = ctx.createOscillator();
          osc.type = 'square';
          osc.frequency.value = accent === 'strong' ? f : f * 0.85;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.value = f;
          bp.Q.value = 3;
          osc.connect(bp).connect(g);
          osc.start(time);
          osc.stop(time + 0.14);
        });
        g.connect(out);
        break;
      }
      case 'hihat': {
        // metallic noise burst: filtered white noise
        const dur = 0.06;
        const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < data.length; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        const noise = ctx.createBufferSource();
        noise.buffer = buf;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = accent === 'strong' ? 7000 : 5500;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.9, time);
        g.gain.exponentialRampToValueAtTime(0.001, time + dur);
        noise.connect(hp).connect(g).connect(out);
        noise.start(time);
        break;
      }
    }

    void beatIndex;
    void barNumber;
  }

  /** Play a sustained sine reference tone for the tuner. */
  playReferenceTone(freq: number, volume = 0.5): void {
    this.stopReferenceTone();
    const ctx = this.ensureCtx();
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, ctx.currentTime);
    g.gain.linearRampToValueAtTime(volume, ctx.currentTime + 0.05);
    g.connect(ctx.destination);
    osc.connect(g);
    osc.start();
    this.refOsc = osc;
    this.refGain = g;
  }

  private refOsc: OscillatorNode | null = null;
  private refGain: GainNode | null = null;

  stopReferenceTone(): void {
    if (this.refOsc && this.refGain) {
      const ctx = this.ctx!;
      this.refGain.gain.cancelScheduledValues(ctx.currentTime);
      this.refGain.gain.setValueAtTime(this.refGain.gain.value, ctx.currentTime);
      this.refGain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.05);
      this.refOsc.stop(ctx.currentTime + 0.06);
      this.refOsc = null;
      this.refGain = null;
    }
  }

  isReferenceTonePlaying(): boolean {
    return this.refOsc !== null;
  }

  setMasterVolume(v: number): void {
    if (this.master) this.master.gain.value = v;
  }
}
