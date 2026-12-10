import { useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import type { UserData } from '../types';
import { useData } from '../store/data';
import { useToast } from '../store/toast';
import { Button } from './ui';
import { toISODate, uid } from '../lib/utils';

/** Insert or replace the weight for a date, and keep profile weight = latest entry. */
export function upsertWeight(d: UserData, date: string, weightKg: number): UserData {
  const exists = d.weights.find((w) => w.date === date);
  const weights = (exists ? d.weights.map((w) => (w.date === date ? { ...w, weightKg } : w)) : [...d.weights, { id: uid(), date, weightKg }]).sort((a, b) => a.date.localeCompare(b.date));
  const latest = weights.at(-1)!;
  return { ...d, weights, profile: d.profile ? { ...d.profile, weightKg: latest.weightKg } : d.profile };
}

export default function WeightLogger({ compact }: { compact?: boolean }) {
  const { data, update } = useData();
  const toast = useToast();
  const [date, setDate] = useState(toISODate());
  const [w, setW] = useState('');
  const [err, setErr] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const v = parseFloat(w);
    if (!Number.isFinite(v) || v < 30 || v > 300) return setErr('Enter a weight between 30 and 300 kg.');
    if (date > toISODate()) return setErr("Date can't be in the future.");
    setErr(null);
    const replaced = data.weights.some((x) => x.date === date);
    update((d) => upsertWeight(d, date, Math.round(v * 10) / 10));
    setW('');
    toast(replaced ? 'Weight updated' : 'Weight logged');
  };

  return (
    <form onSubmit={submit} noValidate>
      <div className={compact ? 'flex gap-2' : 'grid gap-2 sm:grid-cols-[1fr_1fr_auto]'}>
        {!compact && <input type="date" value={date} max={toISODate()} onChange={(e) => setDate(e.target.value)} className="input" aria-label="Date" />}
        <div className="relative flex-1">
          <input type="number" step="0.1" inputMode="decimal" value={w} onChange={(e) => setW(e.target.value)} placeholder={`Today's weight`} className="input pr-10" aria-label="Body weight in kg" />
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted">kg</span>
        </div>
        <Button type="submit">
          <Plus className="h-4 w-4" /> Log
        </Button>
      </div>
      {err && <p className="mt-1 text-xs text-danger">{err}</p>}
    </form>
  );
}
