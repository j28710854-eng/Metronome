import { MetronomeEngine } from './metronome';
import { useMetronome } from '@/store/metronome';

/*
 * Singleton engine instance. The engine reads live settings straight from the
 * metronome store at schedule time, so UI changes take effect without
 * restarting playback.
 */
export const engine = new MetronomeEngine({ get: () => useMetronome.getState() });

// speed trainer needs to raise the store tempo
engine.trainerBpmUpdate = (bpm) => useMetronome.getState().setBpm(bpm);
