import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Camera, ImageOff, Lock, Pencil, Ruler, Save, Trash2, X } from 'lucide-react';
import type { Measurement, MeasurementField, ProgressPhoto } from '../types';
import { MEASUREMENT_FIELDS } from '../types';
import { useData } from '../store/data';
import { useToast } from '../store/toast';
import { Button, Card, CardHeader, EmptyState, Input, Modal, PageHeader, Select, Spinner, Textarea, useConfirm } from '../components/ui';
import { TrendChart } from '../components/Charts';
import { upsertWeight } from '../components/WeightLogger';
import { cx, fmtDate, round1, toISODate, uid } from '../lib/utils';

const LABEL: Record<MeasurementField, string> = {
  weight: 'Weight',
  height: 'Height',
  chest: 'Chest',
  waist: 'Waist',
  shoulders: 'Shoulders',
  arms: 'Arms',
  forearms: 'Forearms',
  thighs: 'Thighs',
  calves: 'Calves',
  neck: 'Neck',
};
const unit = (f: MeasurementField) => (f === 'weight' ? 'kg' : 'cm');
const RANGE: Record<MeasurementField, [number, number]> = { weight: [30, 300], height: [100, 250], chest: [40, 200], waist: [40, 200], shoulders: [50, 200], arms: [10, 80], forearms: [10, 60], thighs: [20, 120], calves: [15, 70], neck: [20, 70] };

type Draft = { id?: string; date: string; notes: string; values: Partial<Record<MeasurementField, string>> };
const blank = (): Draft => ({ date: toISODate(), notes: '', values: {} });

/** Downscale large photos before storing to keep storage usage modest. */
async function compress(file: File): Promise<Blob> {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('Could not process image'))), 'image/jpeg', 0.85));
}

export default function MeasurementsPage() {
  const { data, update } = useData();
  const toast = useToast();
  const confirm = useConfirm();
  const [draft, setDraft] = useState<Draft>(blank);
  const [errors, setErrors] = useState<Partial<Record<MeasurementField | 'date', string>>>({});
  const [field, setField] = useState<MeasurementField>('waist');
  const formRef = useRef<HTMLDivElement>(null);

  const sorted = useMemo(() => [...data.measurements].sort((a, b) => b.date.localeCompare(a.date)), [data.measurements]);
  const latest = (f: MeasurementField) => sorted.find((m) => m[f] != null);
  const previous = (f: MeasurementField) => sorted.filter((m) => m[f] != null)[1];

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const errs: typeof errors = {};
    const vals: Partial<Record<MeasurementField, number>> = {};
    for (const f of MEASUREMENT_FIELDS) {
      const raw = draft.values[f];
      if (raw == null || raw === '') continue;
      const v = parseFloat(raw);
      const [lo, hi] = RANGE[f];
      if (!Number.isFinite(v) || v < lo || v > hi) errs[f] = `${lo}–${hi} ${unit(f)}`;
      else vals[f] = round1(v);
    }
    if (!draft.date || draft.date > toISODate()) errs.date = 'Choose a date that is not in the future.';
    if (!Object.keys(vals).length && !Object.keys(errs).length) errs.date = 'Enter at least one measurement.';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    update((d) => {
      const existing = draft.id ? d.measurements.find((m) => m.id === draft.id) : d.measurements.find((m) => m.date === draft.date);
      const entry: Measurement = { ...(draft.id ? {} : existing ?? {}), id: existing?.id ?? uid(), date: draft.date, notes: draft.notes, ...vals };
      if (draft.id) for (const f of MEASUREMENT_FIELDS) if (vals[f] == null) delete entry[f];
      let next = { ...d, measurements: [...d.measurements.filter((m) => m.id !== entry.id), entry] };
      if (vals.weight) next = upsertWeight(next, draft.date, vals.weight);
      if (vals.height && next.profile) next = { ...next, profile: { ...next.profile, heightCm: vals.height } };
      return next;
    });
    toast(draft.id ? 'Measurements updated' : 'Measurements saved');
    setDraft(blank());
  };

  const edit = (m: Measurement) => {
    setDraft({ id: m.id, date: m.date, notes: m.notes, values: Object.fromEntries(MEASUREMENT_FIELDS.filter((f) => m[f] != null).map((f) => [f, String(m[f])])) });
    formRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const chart = [...data.measurements]
    .filter((m) => m[field] != null)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((m) => ({ date: fmtDate(m.date, { day: 'numeric', month: 'short' }), value: m[field]! }));

  return (
    <div>
      <PageHeader title="Body Measurements" subtitle="Track how your body is changing beyond the scale." />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {MEASUREMENT_FIELDS.map((f) => {
          const l = latest(f);
          const p = previous(f);
          const diff = l && p ? round1(l[f]! - p[f]!) : null;
          return (
            <button key={f} onClick={() => setField(f)} className={cx('card p-4 text-left transition hover:border-lime/40', field === f && 'border-lime/70')} aria-pressed={field === f}>
              <div className="text-xs font-medium uppercase tracking-wider text-muted">{LABEL[f]}</div>
              <div className="mt-1 font-display text-xl font-bold">{l ? `${l[f]} ${unit(f)}` : '—'}</div>
              <div className="text-xs text-muted">{diff != null ? `${diff > 0 ? '+' : ''}${diff} since last` : l ? fmtDate(l.date) : 'No data'}</div>
            </button>
          );
        })}
      </div>

      <div className="mb-6 grid gap-4 lg:grid-cols-[1fr_400px]">
        <Card>
          <CardHeader icon={<Ruler className="h-4 w-4" />} title={`${LABEL[field]} over time`} action={<Select value={field} onChange={(e) => setField(e.target.value as MeasurementField)} aria-label="Measurement">{MEASUREMENT_FIELDS.map((f) => <option key={f} value={f}>{LABEL[f]}</option>)}</Select>} />
          <TrendChart data={chart} x="date" y="value" name={LABEL[field]} unit={unit(field)} domainPad={2} emptyText={`No ${LABEL[field].toLowerCase()} measurements yet`} />
        </Card>

        <div ref={formRef} className="scroll-mt-24">
          <Card>
            <CardHeader icon={<Pencil className="h-4 w-4" />} title={draft.id ? 'Edit measurements' : 'Record measurements'} subtitle="Leave any field blank to skip it" action={draft.id && <Button size="sm" variant="ghost" onClick={() => setDraft(blank())}><X className="h-3.5 w-3.5" /> Cancel</Button>} />
            <form onSubmit={submit} className="space-y-3" noValidate>
              <Input label="Date" type="date" max={toISODate()} value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} error={errors.date} />
              <div className="grid grid-cols-2 gap-3">
                {MEASUREMENT_FIELDS.map((f) => (
                  <Input
                    key={f}
                    label={LABEL[f]}
                    type="number"
                    step="0.1"
                    inputMode="decimal"
                    suffix={unit(f)}
                    value={draft.values[f] ?? ''}
                    onChange={(e) => setDraft({ ...draft, values: { ...draft.values, [f]: e.target.value } })}
                    error={errors[f]}
                  />
                ))}
              </div>
              <Textarea label="Notes" value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value.slice(0, 200) })} placeholder="e.g. measured in the morning" />
              <Button type="submit" className="w-full">
                <Save className="h-4 w-4" /> {draft.id ? 'Update' : 'Save'} measurements
              </Button>
            </form>
          </Card>
        </div>
      </div>

      <Card className="mb-6">
        <CardHeader icon={<Ruler className="h-4 w-4" />} title="Measurement history" />
        {sorted.length ? (
          <div className="scrollbar-thin overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-muted">
                  <th className="pb-2 font-semibold">Date</th>
                  {MEASUREMENT_FIELDS.map((f) => (
                    <th key={f} className="pb-2 font-semibold">
                      {LABEL[f]}
                    </th>
                  ))}
                  <th />
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {sorted.map((m) => (
                  <tr key={m.id}>
                    <td className="py-2.5 pr-3 font-medium" title={m.notes}>
                      {fmtDate(m.date)}
                    </td>
                    {MEASUREMENT_FIELDS.map((f) => (
                      <td key={f} className="py-2.5 pr-3 text-muted">
                        {m[f] ?? '—'}
                      </td>
                    ))}
                    <td className="whitespace-nowrap py-2.5 text-right">
                      <button className="mr-2 text-muted hover:text-lime" aria-label={`Edit ${m.date}`} onClick={() => edit(m)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        className="text-muted hover:text-danger"
                        aria-label={`Delete ${m.date}`}
                        onClick={async () => {
                          if (await confirm({ title: 'Delete this entry?', message: fmtDate(m.date), confirmLabel: 'Delete', danger: true })) {
                            update((d) => ({ ...d, measurements: d.measurements.filter((x) => x.id !== m.id) }));
                            toast('Entry deleted', 'info');
                          }
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon={<Ruler className="h-5 w-5" />} title="No measurements yet" description="Measure the same spots at the same time of day for the most reliable comparisons." />
        )}
      </Card>

      <ProgressPhotos />
    </div>
  );
}

function PhotoThumb({ photo, onOpen }: { photo: ProgressPhoto; onOpen: (url: string) => void }) {
  const { repo } = useData();
  const [url, setUrl] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let revoke: string | null = null;
    let cancelled = false;
    repo.photoUrl(photo.storagePath).then((u) => {
      if (cancelled) return;
      if (u?.startsWith('blob:')) revoke = u;
      setUrl(u);
    });
    return () => {
      cancelled = true;
      if (revoke) URL.revokeObjectURL(revoke);
    };
  }, [photo.storagePath, repo]);
  if (url === undefined) return <div className="aspect-[3/4] animate-pulse rounded-xl bg-surface2" />;
  if (!url)
    return (
      <div className="grid aspect-[3/4] place-items-center rounded-xl bg-surface2 text-muted">
        <ImageOff className="h-6 w-6" />
      </div>
    );
  return (
    <button onClick={() => onOpen(url)} className="block w-full overflow-hidden rounded-xl">
      <img src={url} alt={`Progress photo ${photo.date}`} className="aspect-[3/4] w-full object-cover transition hover:scale-105" />
    </button>
  );
}

function ProgressPhotos() {
  const { data, update, repo, userId } = useData();
  const toast = useToast();
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<string | null>(null);
  const [date, setDate] = useState(toISODate());
  const [note, setNote] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const upload = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast('Please choose an image file', 'error');
    if (file.size > 15 * 1024 * 1024) return toast('Image must be under 15 MB', 'error');
    setBusy(true);
    try {
      const blob = await compress(file);
      const id = uid();
      const storagePath = await repo.putPhoto(userId, id, blob);
      update((d) => ({ ...d, photos: [...d.photos, { id, date, note: note.trim().slice(0, 100), storagePath }] }));
      setNote('');
      toast('Photo saved privately');
    } catch (e) {
      toast(`Upload failed: ${(e as Error).message}`, 'error');
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const photos = [...data.photos].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <Card>
      <CardHeader icon={<Camera className="h-4 w-4" />} title="Progress photos" subtitle="Optional" />
      <p className="mb-4 flex items-center gap-2 text-xs text-muted">
        <Lock className="h-3.5 w-3.5 text-lime" />
        Photos are private: stored only in this browser (local mode) or in a private storage bucket only your account can read (cloud mode).
      </p>
      <div className="mb-5 grid gap-2 sm:grid-cols-[160px_1fr_auto]">
        <input type="date" value={date} max={toISODate()} onChange={(e) => setDate(e.target.value)} className="input" aria-label="Photo date" />
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional)" className="input" aria-label="Photo note" />
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
        <Button onClick={() => fileRef.current?.click()} loading={busy}>
          <Camera className="h-4 w-4" /> Add photo
        </Button>
      </div>
      {busy && <Spinner label="Saving photo…" />}
      {photos.length ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {photos.map((p) => (
            <div key={p.id} className="group relative">
              <PhotoThumb photo={p} onOpen={setView} />
              <div className="mt-1.5 flex items-center justify-between text-xs">
                <span className="truncate text-muted" title={p.note}>
                  {fmtDate(p.date)}
                </span>
                <button
                  className="text-muted hover:text-danger"
                  aria-label={`Delete photo ${p.date}`}
                  onClick={async () => {
                    if (!(await confirm({ title: 'Delete this photo?', confirmLabel: 'Delete', danger: true }))) return;
                    await repo.deletePhoto(p.storagePath).catch(() => undefined);
                    update((d) => ({ ...d, photos: d.photos.filter((x) => x.id !== p.id) }));
                    toast('Photo deleted', 'info');
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        !busy && <EmptyState icon={<Camera className="h-5 w-5" />} title="No photos yet" description="Take photos in the same lighting and pose every few weeks to compare." />
      )}
      <Modal open={!!view} onClose={() => setView(null)} title="Progress photo" size="lg">
        {view && <img src={view} alt="Progress photo" className="mx-auto max-h-[70vh] rounded-xl" />}
      </Modal>
    </Card>
  );
}
