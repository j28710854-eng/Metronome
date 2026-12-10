import { useMemo, useState } from 'react';
import {
  Search, Plus, Copy, Trash2, Pencil, ListMusic, Play, Download, Upload,
  ArrowUpDown, StickyNote, X, Check,
} from 'lucide-react';
import type { Song } from '@/types';
import { useSongs, makeSong } from '@/store/songs';
import { useMetronome, normalizeAccents } from '@/store/metronome';
import { useAppStatus } from '@/store/app';
import { keyName, SCALES, NOTE_NAMES_SHARP, NOTE_NAMES_FLAT } from '@/utils/music';
import { SongEditor } from '@/components/SongEditor';
import { TempoMapEditor } from '@/components/TempoMapEditor';
import { NotesSlideUp } from '@/components/NotesSlideUp';
import { exportAll, exportSong, importData } from '@/utils/transfer';

type SortKey = 'name' | 'tempo' | 'recent';

export function SongListScreen() {
  const songs = useSongs((s) => s.songs);
  const setlists = useSongs((s) => s.setlists);
  const addSong = useSongs((s) => s.addSong);
  const deleteSong = useSongs((s) => s.deleteSong);
  const duplicateSong = useSongs((s) => s.duplicateSong);
  const updateSong = useSongs((s) => s.updateSong);
  const addSetlist = useSongs((s) => s.addSetlist);
  const updateSetlist = useSongs((s) => s.updateSetlist);
  const deleteSetlist = useSongs((s) => s.deleteSetlist);
  const replaceAll = useSongs((s) => s.replaceAll);

  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortKey>('recent');
  const [filterKey, setFilterKey] = useState<string>('all');
  const [filterTag, setFilterTag] = useState<string>('all');
  const [editing, setEditing] = useState<Song | null>(null);
  const [notesSongId, setNotesSongId] = useState<string | null>(null);
  const [activeSetlist, setActiveSetlist] = useState<string | null>(null);
  const [importMsg, setImportMsg] = useState<string | null>(null);

  const allTags = useMemo(() => {
    const t = new Set<string>();
    songs.forEach((s) => s.tags.forEach((tag) => t.add(tag)));
    return Array.from(t).sort();
  }, [songs]);

  const filtered = useMemo(() => {
    let list = [...songs];
    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (s) =>
          s.title.toLowerCase().includes(q) ||
          s.artist.toLowerCase().includes(q) ||
          s.notes.toLowerCase().includes(q) ||
          s.tags.some((t) => t.toLowerCase().includes(q))
      );
    }
    if (filterKey !== 'all') {
      const [root, scale] = filterKey.split('|');
      list = list.filter((s) => String(s.keyRoot) === root && s.keyScale === scale);
    }
    if (filterTag !== 'all') {
      list = list.filter((s) => s.tags.includes(filterTag));
    }
    switch (sort) {
      case 'name':
        list.sort((a, b) => a.title.localeCompare(b.title));
        break;
      case 'tempo':
        list.sort((a, b) => a.bpm - b.bpm);
        break;
      case 'recent':
        list.sort((a, b) => b.lastUsedAt - a.lastUsedAt);
        break;
    }
    return list;
  }, [songs, query, sort, filterKey, filterTag]);

  const loadSong = (song: Song, fromSetlist?: string) => {
    const m = useMetronome.getState();
    m.setBpm(song.bpm);
    m.setTimeSig(song.timeSig.num, song.timeSig.den);
    m.setAccents(normalizeAccents(song.accents, song.timeSig.num));
    m.patch({
      sound: song.sound,
      tempoMap: song.tempoMap,
      tempoMapEnabled: song.tempoMap.length > 0,
      speedTrainer: { ...m.speedTrainer, enabled: false },
    });
    updateSong(song.id, { lastUsedAt: Date.now() });
    useAppStatus.getState().setLoadedSong({ id: song.id, name: song.title, fromSetlist });
  };

  const setlist = setlists.find((sl) => sl.id === activeSetlist) ?? null;
  const setlistSongs = setlist
    ? setlist.songIds.map((id) => songs.find((s) => s.id === id)).filter(Boolean) as Song[]
    : [];

  const stepSong = (dir: -1 | 1) => {
    if (!setlist || setlistSongs.length === 0) return;
    const currentIdx = setlistSongs.findIndex((s) => s.id === useAppStatus.getState().loadedSong?.id);
    let next: number;
    if (currentIdx === -1) next = dir === 1 ? 0 : setlistSongs.length - 1;
    else next = (currentIdx + dir + setlistSongs.length) % setlistSongs.length;
    loadSong(setlistSongs[next], setlist.name);
  };

  const handleImport = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result));
        const res = importData(data, replaceAll, addSong, addSetlist, updateSetlist);
        setImportMsg(res);
        setTimeout(() => setImportMsg(null), 3000);
      } catch {
        setImportMsg('Import failed: not a valid backup file.');
        setTimeout(() => setImportMsg(null), 3000);
      }
    };
    reader.readAsText(file);
  };

  const [newSetlistName, setNewSetlistName] = useState('');

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-24 pt-4">
      {/* search + actions */}
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-[180px] flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search songs, artists, tags…"
            aria-label="Search songs"
            className="input-base pl-9"
          />
        </div>
        <button
          type="button"
          className="btn-primary"
          onClick={() => setEditing(makeSong({ title: '' }))}
        >
          <Plus size={18} /> Add
        </button>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
        <label className="flex items-center gap-1 text-neutral-400">
          <ArrowUpDown size={14} />
          <select
            aria-label="Sort songs"
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            className="h-10 rounded-lg border border-neutral-700 bg-neutral-900 px-2 text-neutral-200"
          >
            <option value="recent">Recently used</option>
            <option value="name">Name</option>
            <option value="tempo">Tempo</option>
          </select>
        </label>
        <select
          aria-label="Filter by key"
          value={filterKey}
          onChange={(e) => setFilterKey(e.target.value)}
          className="h-10 rounded-lg border border-neutral-700 bg-neutral-900 px-2 text-neutral-200"
        >
          <option value="all">All keys</option>
          {NOTE_NAMES_SHARP.map((n, i) =>
            SCALES.slice(0, 2).map((sc) => (
              <option key={`${i}-${sc.id}`} value={`${i}|${sc.id}`}>
                {n} {sc.name}
              </option>
            ))
          )}
          {songs.some((s) => !['major', 'minor'].includes(s.keyScale)) &&
            SCALES.filter((sc) => !['major', 'minor'].includes(sc.id)).map((sc) => (
              <option key={sc.id} value={`|${sc.id}`}>… {sc.name}</option>
            ))}
        </select>
        {allTags.length > 0 && (
          <select
            aria-label="Filter by tag"
            value={filterTag}
            onChange={(e) => setFilterTag(e.target.value)}
            className="h-10 rounded-lg border border-neutral-700 bg-neutral-900 px-2 text-neutral-200"
          >
            <option value="all">All tags</option>
            {allTags.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        )}
      </div>

      {importMsg && (
        <div className="mb-4 rounded-xl border border-teal-500/40 bg-teal-500/10 px-4 py-2 text-sm text-teal-200">
          {importMsg}
        </div>
      )}

      {/* Setlists */}
      <div className="card mb-4 px-4 py-4">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-neutral-200">
            <ListMusic size={16} /> Setlists
          </h2>
          <div className="flex gap-2">
            <input
              value={newSetlistName}
              onChange={(e) => setNewSetlistName(e.target.value)}
              placeholder="New setlist name"
              aria-label="New setlist name"
              className="h-9 w-40 rounded-lg border border-neutral-700 bg-neutral-900 px-2 text-sm text-neutral-100 placeholder:text-neutral-500 focus:border-teal-500 focus:outline-none"
            />
            <button
              type="button"
              aria-label="Create setlist"
              onClick={() => {
                const name = newSetlistName.trim();
                if (!name) return;
                const sl = addSetlist(name);
                setActiveSetlist(sl.id);
                setNewSetlistName('');
              }}
              className="btn-secondary !min-h-[36px] !px-3"
            >
              <Plus size={14} />
            </button>
          </div>
        </div>
        {setlists.length === 0 ? (
          <p className="text-sm text-neutral-500">Group songs into setlists to step through them on stage.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {setlists.map((sl) => (
              <button
                key={sl.id}
                type="button"
                onClick={() => setActiveSetlist(activeSetlist === sl.id ? null : sl.id)}
                className={`min-h-[40px] rounded-xl border px-3 text-sm ${
                  activeSetlist === sl.id
                    ? 'border-teal-500 bg-teal-500/15 text-teal-300'
                    : 'border-neutral-700 bg-neutral-900 text-neutral-300'
                }`}
              >
                {sl.name} <span className="text-neutral-500">({sl.songIds.length})</span>
              </button>
            ))}
          </div>
        )}

        {setlist && (
          <div className="mt-3 space-y-2 rounded-xl bg-neutral-800/50 p-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-neutral-200">{setlist.name}</p>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Delete setlist"
                  onClick={() => {
                    deleteSetlist(setlist.id);
                    setActiveSetlist(null);
                  }}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-400 hover:text-red-400"
                >
                  <Trash2 size={14} />
                </button>
                <button
                  type="button"
                  aria-label="Close setlist"
                  onClick={() => setActiveSetlist(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-400 hover:text-white"
                >
                  <X size={14} />
                </button>
              </div>
            </div>
            {setlistSongs.map((s, idx) => (
              <div key={s.id} className="flex items-center gap-2 rounded-lg bg-neutral-900/60 px-2 py-1.5">
                <span className="w-5 text-center text-xs tabular text-neutral-500">{idx + 1}</span>
                <span className="min-w-0 flex-1 truncate text-sm text-neutral-200">{s.title}</span>
                <button
                  type="button"
                  aria-label={`Remove ${s.title} from setlist`}
                  onClick={() =>
                    updateSetlist(setlist.id, {
                      songIds: setlist.songIds.filter((id) => id !== s.id),
                    })
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 hover:text-red-400"
                >
                  <X size={13} />
                </button>
              </div>
            ))}
            {songs.length > 0 && (
              <select
                aria-label="Add song to setlist"
                value=""
                onChange={(e) => {
                  const id = e.target.value;
                  if (id && !setlist.songIds.includes(id)) {
                    updateSetlist(setlist.id, { songIds: [...setlist.songIds, id] });
                  }
                }}
                className="h-10 w-full rounded-lg border border-neutral-700 bg-neutral-900 px-2 text-sm text-neutral-200"
              >
                <option value="">+ Add song to this setlist…</option>
                {songs
                  .filter((s) => !setlist.songIds.includes(s.id))
                  .map((s) => (
                    <option key={s.id} value={s.id}>{s.title}</option>
                  ))}
              </select>
            )}
            {setlistSongs.length > 0 && (
              <div className="flex items-center justify-between pt-1">
                <p className="text-xs text-neutral-500">
                  Prev/Next Song buttons appear on the Metronome screen.
                </p>
                <button type="button" className="btn-primary !min-h-[40px]" onClick={() => stepSong(1)}>
                  <Play size={14} /> Load first
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* song grid */}
      {filtered.length === 0 ? (
        <div className="card px-4 py-10 text-center text-neutral-400">
          <p className="mb-2">No songs match.</p>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setQuery('');
              setFilterKey('all');
              setFilterTag('all');
            }}
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {filtered.map((song) => (
            <div key={song.id} className="card flex flex-col p-4">
              <div className="mb-2 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="truncate text-base font-semibold text-neutral-100">{song.title || 'Untitled'}</h3>
                  {song.artist && (
                    <p className="truncate text-sm text-neutral-400">{song.artist}</p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    aria-label={`Load ${song.title} into metronome`}
                    onClick={() => loadSong(song)}
                    className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-500/15 text-teal-300 hover:bg-teal-500/25"
                  >
                    <Play size={18} />
                  </button>
                </div>
              </div>

              <div className="mb-3 flex flex-wrap gap-1.5 text-xs">
                <span className="rounded-full bg-neutral-800 px-2 py-0.5 tabular text-neutral-300">
                  {song.bpm} BPM
                </span>
                <span className="rounded-full bg-neutral-800 px-2 py-0.5 text-neutral-300">
                  {song.timeSig.num}/{song.timeSig.den}
                </span>
                <span className="rounded-full bg-neutral-800 px-2 py-0.5 text-neutral-300">
                  {keyName(song.keyRoot, song.keyScale, false)}
                </span>
                {song.tempoMap.length > 0 && (
                  <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-amber-300">
                    Tempo map
                  </span>
                )}
                {song.tags.map((t) => (
                  <span key={t} className="rounded-full bg-teal-500/10 px-2 py-0.5 text-teal-300">
                    #{t}
                  </span>
                ))}
              </div>

              <div className="mt-auto flex items-center gap-1">
                <button type="button" className="btn-ghost !min-h-[40px] !px-3" onClick={() => setEditing({ ...song })}>
                  <Pencil size={15} /> Edit
                </button>
                <button
                  type="button"
                  className="btn-ghost !min-h-[40px] !px-3"
                  aria-label={`Open notes for ${song.title}`}
                  onClick={() => setNotesSongId(song.id)}
                >
                  <StickyNote size={15} />
                </button>
                <button
                  type="button"
                  className="btn-ghost !min-h-[40px] !px-3"
                  aria-label={`Duplicate ${song.title}`}
                  onClick={() => duplicateSong(song.id)}
                >
                  <Copy size={15} />
                </button>
                <button
                  type="button"
                  className="btn-ghost !min-h-[40px] !px-3"
                  aria-label={`Share ${song.title}`}
                  onClick={() => exportSong(song)}
                >
                  <Download size={15} />
                </button>
                <DeleteSongButton onDelete={() => deleteSong(song.id)} title={song.title} />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* backup / restore */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-neutral-800 px-4 py-3">
        <p className="text-sm text-neutral-400">Backup or restore all songs & setlists</p>
        <div className="flex gap-2">
          <button type="button" className="btn-secondary !min-h-[40px]" onClick={() => exportAll(songs, setlists)}>
            <Download size={15} /> Export all
          </button>
          <label className="btn-secondary !min-h-[40px] cursor-pointer">
            <Upload size={15} /> Import
            <input
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleImport(f);
                e.currentTarget.value = '';
              }}
            />
          </label>
        </div>
      </div>

      {/* editors */}
      {editing && (
        <SongEditor
          song={editing}
          onClose={() => setEditing(null)}
          onSave={(s) => {
            if (s.title.trim() === '' && !songs.some((x) => x.id === s.id)) {
              // new song
              addSong({ ...s, title: 'Untitled Song' });
            } else {
              updateSong(s.id, s);
            }
            setEditing(null);
          }}
          onDelete={() => {
            deleteSong(editing.id);
            setEditing(null);
          }}
          onLoadTempoMapSample={() => {
            void 0;
          }}
        />
      )}

      {notesSongId && (
        <NotesSlideUp songId={notesSongId} open onClose={() => setNotesSongId(null)} />
      )}

      {/* setlist prev/next is surfaced on the metronome screen via useAppStatus */}
      {setlist && setlistSongs.length > 0 && (
        <SetlistStepper
          onPrev={() => stepSong(-1)}
          onNext={() => stepSong(1)}
          name={setlist.name}
        />
      )}
    </div>
  );
}

function DeleteSongButton({ onDelete, title }: { onDelete: () => void; title: string }) {
  const [confirm, setConfirm] = useState(false);
  return confirm ? (
    <span className="flex items-center gap-1">
      <button
        type="button"
        className="btn-ghost !min-h-[40px] !px-2 text-red-400"
        aria-label={`Confirm delete ${title}`}
        onClick={onDelete}
      >
        <Check size={15} />
      </button>
      <button
        type="button"
        className="btn-ghost !min-h-[40px] !px-2"
        aria-label="Cancel delete"
        onClick={() => setConfirm(false)}
      >
        <X size={15} />
      </button>
    </span>
  ) : (
    <button
      type="button"
      className="btn-ghost !min-h-[40px] !px-3"
      aria-label={`Delete ${title}`}
      onClick={() => setConfirm(true)}
    >
      <Trash2 size={15} />
    </button>
  );
}

function SetlistStepper({ onPrev, onNext, name }: { onPrev: () => void; onNext: () => void; name: string }) {
  const { setLoadedSong, loadedSong } = useAppStatus();
  void setLoadedSong;
  void loadedSong;
  void name;
  return (
    <div className="fixed inset-x-0 bottom-16 z-30 flex justify-center px-4">
      <div className="flex items-center gap-2 rounded-2xl border border-neutral-700 bg-neutral-900/95 px-3 py-2 shadow-xl">
        <span className="max-w-24 truncate text-xs text-neutral-500">{name}</span>
        <button type="button" className="btn-secondary !min-h-[38px] !px-3" onClick={onPrev}>
          ◀ Prev
        </button>
        <button type="button" className="btn-secondary !min-h-[38px] !px-3" onClick={onNext}>
          Next ▶
        </button>
      </div>
    </div>
  );
}

