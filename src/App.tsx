import { useEffect, useState } from 'react';
import {
  ListMusic, PlayCircle, AudioLines, MousePointerClick, StickyNote, Settings,
} from 'lucide-react';
import type { TabId } from '@/types';
import { useUi, useSettings } from '@/store/settings';
import { MetronomeScreen } from '@/screens/MetronomeScreen';
import { SongListScreen } from '@/screens/SongListScreen';
import { TunerScreen } from '@/screens/TunerScreen';
import { TapScreen } from '@/screens/TapScreen';
import { NotesScreen } from '@/screens/NotesScreen';
import { SettingsSheet } from '@/components/SettingsSheet';

const TABS: { id: TabId; label: string; icon: React.ReactNode }[] = [
  { id: 'songs', label: 'Songs', icon: <ListMusic size={20} /> },
  { id: 'metronome', label: 'Metronome', icon: <PlayCircle size={20} /> },
  { id: 'tuner', label: 'Tuner', icon: <AudioLines size={20} /> },
  { id: 'tap', label: 'Tap', icon: <MousePointerClick size={20} /> },
  { id: 'notes', label: 'Notes', icon: <StickyNote size={20} /> },
];

export default function App() {
  const tab = useUi((s) => s.tab);
  const setTab = useUi((s) => s.setTab);
  const theme = useSettings((s) => s.theme);
  const largeText = useSettings((s) => s.largeText);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // apply theme + large-text classes to the document
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('light', theme === 'light');
  }, [theme]);

  useEffect(() => {
    document.documentElement.classList.toggle('large-text', largeText);
  }, [largeText]);

  // document title
  useEffect(() => {
    document.title = 'BeatKeeper — Metronome Toolkit';
  }, []);

  return (
    <div className="flex min-h-screen flex-col">
      {/* top bar */}
      <header className="topbar sticky top-0 z-30 border-b backdrop-blur">
        <div className="mx-auto flex w-full max-w-2xl items-center justify-between px-4 py-2">
          <span className="flex items-center gap-2 text-sm font-bold tracking-wide">
            <AudioLines size={18} className="text-teal-400" />
            BeatKeeper
          </span>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Open settings"
            className="topbar-btn flex h-11 w-11 items-center justify-center rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-400"
          >
            <Settings size={20} />
          </button>
        </div>
        <nav
          aria-label="Main navigation"
          className="mx-auto flex w-full max-w-2xl gap-1 overflow-x-auto px-2 pb-1"
        >
          {TABS.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-[44px] flex-1 shrink-0 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-400 ${
                  active
                    ? 'bg-teal-500/15 text-teal-300'
                    : 'topbar-btn'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      {/* screens */}
      <main className="flex-1">
        {tab === 'metronome' && <MetronomeScreen />}
        {tab === 'songs' && <SongListScreen />}
        {tab === 'tuner' && <TunerScreen active={tab === 'tuner'} />}
        {tab === 'tap' && <TapScreen />}
        {tab === 'notes' && <NotesScreen />}
      </main>

      <SettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
