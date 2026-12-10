/*
 * Pitch detection via McLeod Pitch Method (MPM) with a normalized square
 * difference function (NSDF). Accurate from ~27 Hz to ~4200 Hz given a
 * reasonable buffer size (2048 samples at 44.1/48 kHz covers C1..C8).
 */

export interface PitchResult {
  freq: number; // detected frequency in Hz
  clarity: number; // 0..1
}

export function detectPitch(buffer: Float32Array, sampleRate: number): PitchResult | null {
  const n = buffer.length;
  // Trimming with RMS gate: ignore near-silence (noise gate)
  let rms = 0;
  for (let i = 0; i < n; i++) rms += buffer[i] * buffer[i];
  rms = Math.sqrt(rms / n);
  if (rms < 0.008) return null;

  const maxFreq = 4200;
  const minFreq = 27;
  const maxLag = Math.min(Math.floor(sampleRate / minFreq), n - 1);
  const minLag = Math.max(2, Math.floor(sampleRate / maxFreq));

  // NSDF
  const nsdf = new Float32Array(maxLag + 1);
  for (let lag = minLag; lag <= maxLag; lag++) {
    let acf = 0;
    let divSum = 0;
    for (let i = 0; i < n - lag; i++) {
      acf += buffer[i] * buffer[i + lag];
      divSum += buffer[i] * buffer[i] + buffer[i + lag] * buffer[i + lag];
    }
    nsdf[lag] = divSum > 0 ? (2 * acf) / divSum : 0;
  }

  // Find first positive peak above threshold, then pick the best peak
  const threshold = 0.9;
  const peaks: number[] = [];
  let i = minLag;
  while (i <= maxLag) {
    if (nsdf[i] > 0) {
      // find local max
      let j = i;
      while (j + 1 <= maxLag && nsdf[j + 1] > nsdf[j]) j++;
      if (nsdf[i] > threshold) {
        peaks.push(j);
      }
      i = j + 1;
    } else {
      i++;
    }
  }

  if (peaks.length === 0) {
    // fallback: best local max anywhere
    let bestLag = -1;
    let bestVal = threshold;
    for (let lag = minLag; lag <= maxLag; lag++) {
      if (nsdf[lag] > bestVal) {
        bestVal = nsdf[lag];
        bestLag = lag;
      }
    }
    if (bestLag < 0) return null;
    peaks.push(bestLag);
  }

  // choose the smallest lag peak (fundamental) among candidates
  peaks.sort((a, b) => a - b);
  const lag = peaks[0];

  // Parabolic interpolation around the peak for sub-sample accuracy
  const y0 = nsdf[lag - 1] ?? nsdf[lag];
  const y1 = nsdf[lag];
  const y2 = nsdf[lag + 1] ?? nsdf[lag];
  const denom = 2 * (2 * y1 - y0 - y2);
  const shift = denom !== 0 ? (y2 - y0) / denom : 0;
  const refinedLag = lag + Math.max(-1, Math.min(1, shift));

  const freq = sampleRate / refinedLag;
  if (freq < minFreq || freq > maxFreq) return null;
  return { freq, clarity: y1 };
}
