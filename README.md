# BeatKeeper — Metronome Toolkit

A mobile-first PWA for musicians: a hardware-feel metronome with a programmable
tempo map, a chromatic tuner, a tap counter, song sheets with setlists, and
notes — all offline-capable and installable.

## Features

- **Metronome** — sample-accurate lookahead scheduler (Web Audio API), 5 click
  sounds, per-beat accents, subdivisions, tap tempo, count-in, speed trainer,
  flash mode, vibration, wake lock.
- **Tempo map** — multi-section maps with per-section tempo, time signature and
  gradual ramps; loop all/range; live progress display.
- **Song list** — song sheets with tempo, time signature, key/scale, tags,
  tempo map and notes; setlists with prev/next stepping; JSON backup/restore.
- **Chromatic tuner** — McLeod pitch method detection (27 Hz–4.2 kHz), needle
  gauge, instrument presets, adjustable A4 reference, reference tones.
- **Tap counter** — BPM measurement + simple counter with stats.
- **Notes** — per-song notes plus general notes, searchable, large-text mode.

## Run

```bash
npm install
npm run dev
```

## Build & deploy

```bash
npm run build   # outputs to dist/
npm run preview # serve the production build locally
```

Deploy the `dist/` folder to any static host (Netlify, Vercel, GitHub Pages).
No server-side code is required.

## Install as an app

- **iOS Safari:** Share → Add to Home Screen.
- **Android Chrome:** menu → Install app / Add to Home Screen.
- **Desktop Chrome/Edge:** install icon in the address bar.

Once installed (or after first load), the service worker caches the app shell
so BeatKeeper works fully offline.
