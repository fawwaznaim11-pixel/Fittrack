import { Check, Minus, Plus } from 'lucide-react';
import type { EquipmentId, UserEquipment } from '../types';
import { EQUIPMENT, EQUIPMENT_PRESETS } from '../data/equipment';
import { cx } from '../lib/utils';

const CATEGORIES = ['Free Weights', 'Bodyweight', 'Resistance', 'Gym Machines', 'Other'] as const;

export function EquipmentPicker({ value, onChange, showNotes = false }: { value: UserEquipment[]; onChange: (v: UserEquipment[]) => void; showNotes?: boolean }) {
  const get = (id: EquipmentId) => value.find((e) => e.id === id);
  const toggle = (id: EquipmentId) => {
    if (id === 'none') return; // bodyweight is always available
    const cur = get(id);
    onChange(cur ? value.filter((e) => e.id !== id) : [...value, { id, quantity: EQUIPMENT.find((x) => x.id === id)?.countable ? 2 : 1, notes: '' }]);
  };
  const setQty = (id: EquipmentId, q: number) => {
    if (q <= 0) onChange(value.filter((e) => e.id !== id));
    else onChange(value.map((e) => (e.id === id ? { ...e, quantity: Math.min(50, q) } : e)));
  };
  const setNotes = (id: EquipmentId, notes: string) => onChange(value.map((e) => (e.id === id ? { ...e, notes } : e)));

  return (
    <div className="space-y-6">
      <div>
        <span className="label">Quick presets</span>
        <div className="flex flex-wrap gap-2">
          {EQUIPMENT_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onChange(p.items.map(([id, quantity]) => ({ id, quantity, notes: '' })))}
              className="rounded-xl border border-line bg-surface2 px-3 py-2 text-left text-xs transition hover:border-lime/60"
            >
              <span className="block font-semibold text-fg">{p.label}</span>
              <span className="text-muted">{p.description}</span>
            </button>
          ))}
        </div>
      </div>
      {CATEGORIES.map((cat) => (
        <div key={cat}>
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">{cat}</h4>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {EQUIPMENT.filter((e) => e.category === cat).map((e) => {
              const owned = e.id === 'none' ? true : !!get(e.id);
              const item = get(e.id);
              return (
                <div key={e.id} className={cx('rounded-xl border p-3 transition', owned ? 'border-lime/70 bg-lime/[.07]' : 'border-line bg-surface2/50')}>
                  <button type="button" onClick={() => toggle(e.id)} aria-pressed={owned} className="flex w-full items-start gap-3 text-left" disabled={e.id === 'none'}>
                    <span className={cx('mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border', owned ? 'border-lime bg-lime text-onlime' : 'border-line')}>{owned && <Check className="h-3.5 w-3.5" strokeWidth={3} />}</span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold">{e.name}</span>
                      <span className="block text-xs text-muted">{e.description}</span>
                    </span>
                  </button>
                  {owned && e.countable && item && (
                    <div className="mt-3 flex items-center justify-between pl-8">
                      <span className="text-xs text-muted">Quantity</span>
                      <div className="flex items-center gap-1">
                        <button type="button" aria-label={`Fewer ${e.name}`} onClick={() => setQty(e.id, item.quantity - 1)} className="grid h-7 w-7 place-items-center rounded-lg bg-surface2 hover:text-lime">
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-8 text-center text-sm font-bold">{item.quantity}</span>
                        <button type="button" aria-label={`More ${e.name}`} onClick={() => setQty(e.id, item.quantity + 1)} className="grid h-7 w-7 place-items-center rounded-lg bg-surface2 hover:text-lime">
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                  {owned && showNotes && item && (
                    <input value={item.notes} onChange={(ev) => setNotes(e.id, ev.target.value)} placeholder="Notes (e.g. 2–12 kg, light band)" className="input mt-3 py-1.5 text-xs" maxLength={80} aria-label={`${e.name} notes`} />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
