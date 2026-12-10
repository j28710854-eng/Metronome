import { useCallback, useEffect, useRef, useState } from 'react';
import { detectPitch } from '@/audio/pitch';
import type { PitchResult } from '@/audio/pitch';

export interface TunerReading {
  freq: number;
  clarity: number;
}

export type MicStatus = 'idle' | 'requesting' | 'running' | 'denied' | 'error' | 'unsupported';

export function useTuner(onReading: (r: TunerReading | null) => void) {
  const [status, setStatus] = useState<MicStatus>('idle');
  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const bufRef = useRef<Float32Array | null>(null);
  const onReadingRef = useRef(onReading);
  onReadingRef.current = onReading;

  const loop = useCallback(() => {
    const analyser = analyserRef.current;
    const ctx = ctxRef.current;
    if (!analyser || !ctx) return;
    let buf = bufRef.current;
    if (!buf || buf.length !== analyser.fftSize) {
      buf = new Float32Array(analyser.fftSize);
      bufRef.current = buf;
    }
    analyser.getFloatTimeDomainData(buf);
    const result: PitchResult | null = detectPitch(buf, ctx.sampleRate);
    onReadingRef.current(result);
    rafRef.current = requestAnimationFrame(loop);
  }, []);

  const start = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus('unsupported');
      return;
    }
    if (status === 'running' || status === 'requesting') return;
    setStatus('requesting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctor();
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      src.connect(analyser);
      streamRef.current = stream;
      ctxRef.current = ctx;
      analyserRef.current = analyser;
      setStatus('running');
      rafRef.current = requestAnimationFrame(loop);
    } catch (err) {
      const e = err as DOMException;
      if (e?.name === 'NotAllowedError' || e?.name === 'SecurityError') setStatus('denied');
      else setStatus('error');
    }
  }, [loop, status]);

  const stop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (ctxRef.current) {
      void ctxRef.current.close();
      ctxRef.current = null;
    }
    analyserRef.current = null;
    onReadingRef.current(null);
    setStatus('idle');
  }, []);

  // stop mic on unmount to save battery
  useEffect(() => stop, [stop]);

  return { status, start, stop };
}
