import { useEffect, useRef } from 'react';
import { useMetronome } from '@/store/metronome';

type WakeLockSentinel = {
  released: boolean;
  release: () => Promise<void>;
  addEventListener: (t: string, cb: () => void) => void;
};
type WakeLockApi = { request: (t: 'screen') => Promise<WakeLockSentinel> };

/**
 * Keeps the screen awake while `active` is true (metronome running).
 * Uses the Screen Wake Lock API with graceful fallback when unsupported
 * (e.g. iOS Safari) — the app simply continues without it.
 */
export function useWakeLock(active: boolean): void {
  const sentinelRef = useRef<WakeLockSentinel | null>(null);

  useEffect(() => {
    const nav = navigator as Navigator & { wakeLock?: WakeLockApi };
    let cancelled = false;

    async function acquire() {
      if (!('wakeLock' in nav)) return;
      try {
        const s = await nav.wakeLock!.request('screen');
        if (cancelled) {
          void s.release();
          return;
        }
        sentinelRef.current = s;
        s.addEventListener('release', () => {
          sentinelRef.current = null;
        });
      } catch {
        // denied or unsupported; non-fatal
      }
    }

    function release() {
      if (sentinelRef.current) {
        void sentinelRef.current.release();
        sentinelRef.current = null;
      }
    }

    function onVisibility() {
      // re-acquire after the screen unlocks / tab returns
      if (document.visibilityState === 'visible' && activeRef.current) {
        void acquire();
      }
    }

    const activeRef = { current: active };
    if (active && useMetronome.getState().keepAwake) void acquire();
    else release();

    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      release();
    };
  }, [active]);
}

export function isWakeLockSupported(): boolean {
  return 'wakeLock' in navigator;
}
