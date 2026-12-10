import { useMemo } from 'react';
import type { TempoMapRow } from '@/types';
import { TIME_SIG_PRESETS, uid } from '@/utils/music';
import { useMetronome } from '@/store/metronome';
import { GripVertical, Plus, Copy, Trash2 } from 'lucide-react';

interface Props {
  rows: TempoMapRow[];
  onChange: (rows: TempoMapRow[]) => void;
}

function barsBefore(rows: TempoMapRow[], index: number): number {
  let sum = 1;
  for (let i = 0; i < index; i++) sum += rows[i].bars;
  return sum;
}

export function totalBarsOf(rows: TempoMapRow[]): number {
  return rows.reduce((acc, r) => acc + r.bars, 0);
}

export function totalDurationOf(rows: TempoMapRow[]): number {
  let seconds = 0;
  rows.forEach((r) => {
    // seconds per bar in this row (beat = denominator)
    const secPerBeat = 60 / r.bpm * (4 / r.timeSig.den);
    seconds += r.bars * r.timeSig.num * secPerBeat;
  });
  return seconds;
}

export function formatDuration(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = Math.round(totalSeconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function TempoMapEditor({ rows, onChange }: Props) {
  const totalBars = useMemo(() => totalBarsOf(rows), [rows]);
  const duration = useMemo(() => totalDurationOf(rows), [rows]);

  const update = (id: string, patch: Partial<TempoMapRow>) => {
    onChange(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const addRow = () => {
    const last = rows[rows.length - 1];
    const row: TempoMapRow = {
      id: uid(),
      bars: 8,
      timeSig: last ? { ...last.timeSig } : { num: 4, den: 4 },
      bpm: last ? last.bpm : useMetronome.getState().bpm,
      ramp: false,
    };
    onChange([...rows, row]);
  };

  const duplicateRow = (index: number) => {
    const src = rows[index];
    if (!src) return;
    const copy = { ...src, id: uid() };
    const next = [...rows.slice(0, index + 1), copy, ...rows.slice(index + 1)];
    onChange(next);
  };

  const deleteRow = (id: string) => {
    onChange(rows.filter((r) => r.id !== id));
  };

  const move = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= rows.length) return;
    const next = [...rows];
    const tmp = next[index];
    next[index] = next[target];
    next[target] = tmp;
    onChange(next);
  };

  if (rows.length === 0) {
    return (
      <div className="py-4 text-center">
        <p className="mb-3 text-sm text-neutral-400">
          Build a tempo map: each row is a section with its own tempo and time signature.
        </p>
        <button type="button" className="btn-primary" onClick={addRow}>
          <Plus size={16} /> Add first section
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="overflow-x-auto pb-1">
        <table className="w-full min-w-[560px] border-separate border-spacing-y-1 text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wide text-neutral-500">
              <th className="px-1 pb-1">#</th>
              <th className="px-1 pb-1">Bar</th>
              <th className="px-1 pb-1">Time sig</th>
              <th className="px-1 pb-1">Bars</th>
              <th className="px-1 pb-1">BPM</th>
              <th className="px-1 pb-1">Ramp</th>
              <th className="px-1 pb-1" />
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={row.id} className="group">
                <td className="rounded-l-xl bg-neutral-800/60 px-2 py-1 text-center text-neutral-400">
                  <span className="flex items-center gap-0.5">
                    <button
                      type="button"
                      aria-label="Move row up"
                      onClick={() => move(i, -1)}
                      disabled={i === 0}
                      className="text-neutral-500 hover:text-teal-300 disabled:opacity-25"
                    >
                      <GripVertical size={12} className="-rotate-90" />
                    </button>
                    {i + 1}
                  </span>
                </td>
                <td className="bg-neutral-800/60 px-2 py-1 text-center tabular text-neutral-300">
                  {barsBefore(rows, i)}
                </td>
                <td className="bg-neutral-800/60 px-1 py-1">
                  <select
                    aria-label="Time signature"
                    value={`${row.timeSig.num}/${row.timeSig.den}`}
                    onChange={(e) => {
                      const [num, den] = e.target.value.split('/').map(Number);
                      update(row.id, { timeSig: { num, den } });
                    }}
                    className="h-9 rounded-lg border border-neutral-700 bg-neutral-900 px-1 text-sm text-neutral-100 focus:border-teal-500 focus:outline-none"
                  >
                    {TIME_SIG_PRESETS.map((p) => (
                      <option key={p.label} value={`${p.num}/${p.den}`}>
                        {p.label}
                      </option>
                    ))}
                    {!TIME_SIG_PRESETS.some(
                      (p) => p.num === row.timeSig.num && p.den === row.timeSig.den
                    ) && (
                      <option value={`${row.timeSig.num}/${row.timeSig.den}`}>
                        {row.timeSig.num}/{row.timeSig.den}
                      </option>
                    )}
                  </select>
                </td>
                <td className="bg-neutral-800/60 px-1 py-1">
                  <input
                    type="number"
                    min={1}
                    max={64}
                    aria-label="Number of bars"
                    value={row.bars}
                    onChange={(e) => {
                      const v = Math.max(1, Math.min(64, Number(e.target.value) || 1));
                      update(row.id, { bars: v });
                    }}
                    className="h-9 w-16 rounded-lg border border-neutral-700 bg-neutral-900 px-2 text-center text-sm tabular text-neutral-100 focus:border-teal-500 focus:outline-none"
                  />
                </td>
                <td className="bg-neutral-800/60 px-1 py-1">
                  <input
                    type="number"
                    min={20}
                    max={300}
                    aria-label="Tempo"
                    value={row.bpm}
                    onChange={(e) => {
                      const v = Math.max(20, Math.min(300, Number(e.target.value) || 20));
                      update(row.id, { bpm: v });
                    }}
                    className="h-9 w-16 rounded-lg border border-neutral-700 bg-neutral-900 px-2 text-center text-sm tabular text-neutral-100 focus:border-teal-500 focus:outline-none"
                  />
                </td>
                <td className="bg-neutral-800/60 px-2 py-1 text-center">
                  <label className="inline-flex cursor-pointer items-center gap-1 text-xs text-neutral-400">
                    <input
                      type="checkbox"
                      aria-label="Gradual ramp to next row"
                      checked={row.ramp}
                      onChange={(e) => update(row.id, { ramp: e.target.checked })}
                      className="h-4 w-4 accent-teal-500"
                    />
                    {row.ramp ? 'Ramp' : 'Jump'}
                  </label>
                </td>
                <td className="rounded-r-xl bg-neutral-800/60 px-1 py-1">
                  <div className="flex items-center justify-end gap-1">
                    <button
                      type="button"
                      aria-label="Duplicate row"
                      onClick={() => duplicateRow(i)}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-400 hover:text-teal-300"
                    >
                      <Copy size={14} />
                    </button>
                    <button
                      type="button"
                      aria-label="Delete row"
                      onClick={() => deleteRow(row.id)}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-400 hover:text-red-400"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <button type="button" className="btn-secondary" onClick={addRow}>
          <Plus size={16} /> Add section
        </button>
        <p className="text-sm tabular text-neutral-400">
          {totalBars} bars total · {formatDuration(duration)}
        </p>
      </div>
    </div>
  );
}
