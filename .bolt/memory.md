# Project memory

## Product intent & audience

- **BeatKeeper**: a musician's practice toolkit PWA with five screens — Songs, Metronome (center/default), Chromatic Tuner, Tap Counter, Notes.
- Audience: working/practicing musicians who use it live on stage and in rehearsal; mobile-first (portrait, no-scroll metronome) but fully usable on desktop.
- All features fully functional; no mock data except 3 sample songs seeded on first launch.

## Brand personality & voice

- Professional music-gear feel: precise, tool-like, reliable — not playful or decorative.
- UI copy should feel like pro audio equipment labeling (short, functional).

## Visual design & UX direction

- Dark charcoal base with a single vibrant accent (electric teal/amber); light theme supported via theme-aware utilities (avoid hardcoded dark colors).
- Hardware-metronome metaphor: huge BPM numerals, big start/stop button, beat indicator circles, accent editor row — all visible without scrolling on a phone.
- Rounded cards, subtle shadows, smooth micro-animations on beat; respect reduced-motion.
- Bottom tab navigation (scrollable top bar on mobile fallback); active tab clearly highlighted; settings gear in header opens a settings sheet.
- Slide-up panels used for notes and settings; "Loaded: <song>" banner with quick Play on the metronome.
- Color-coded accent states (strong/medium/normal/silent); tuner uses red/yellow/green in-tune indicator with analog needle.

## Decisions, constraints & rationale

- Framework: Vite + React + TS, Tailwind, lucide-react icons; `@/` path alias (see `.bolt/prompt` for global instructions — not restated here).
- Audio engine: lookahead scheduler on `AudioContext.currentTime` (~100ms ahead, ~25ms tick), synthesized oscillator clicks (5 sound options), no audio files; AudioContext resumed on first user tap.
- Pitch detection: McLeod Pitch Method in the tuner; mic is stopped when leaving the tab.
- Tempo map: sample-accurate tempo/time-signature changes at bar lines, instant vs. gradual ramp per row.
- Everything autosaves to persisted stores; last-used state (tempo, time sig, accents, volume, theme, active tab) restored on reload.
- PWA layer complete: manifest, icons (generated PNGs), offline service worker.
- Metronome keeps running across tab switches; tuner mic stops instead.
- Folder structure: `components/`, `hooks/`, `store/`, `audio/`, `utils/`; audio scheduler code commented.
- Build and typecheck pass. Not yet verified: actual audio playback (engine and tuner need a manual play test in preview).

## Open questions & assumptions

- Accent color choice (teal vs. amber) hasn't been explicitly confirmed by the user.
- Audio accuracy/latency unverified in a real browser — needs user testing, especially on mobile with screen lock.
- Service worker cache strategy may need refinement if assets change frequently.
- Assumption: default theme is dark; large-text mode applies mainly to Notes stage-reading use case.