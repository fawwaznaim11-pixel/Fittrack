import { useMemo, useState } from 'react';
import { AlertTriangle, Check, Heart, Search, X } from 'lucide-react';
import type { Exercise } from '../types';
import { useData } from '../store/data';
import { Badge, Button, Modal } from './ui';
import BodyMap from './BodyMap';
import { POSITION_LABEL } from '../data/rugby';
import { ExerciseDemo, ExerciseThumb } from './ExerciseDemo';
import { exerciseImages } from '../data/exerciseImages';
import { MUSCLE_LABEL } from '../data/exercises';
import { REQ_LABEL, canPerform, hasReq } from '../data/equipment';
import { allExercises, alternatives, isAvoided } from '../lib/exerciseDb';
import { cx, fmtTarget } from '../lib/utils';

export const DIFF_TONE = { beginner: 'lime', intermediate: 'warn', advanced: 'danger' } as const;

export function setsRepsAdvice(ex: Exercise): string[] {
  const r = fmtTarget(ex.reps[0], ex.reps[1], ex.timed);
  if (ex.type === 'cardio' && ex.reps[0] >= 300) return [`1 continuous bout of ${r}`, 'Keep a conversational effort unless doing intervals'];
  if (ex.timed) return [`Beginner: 2 sets × ${r}`, `Intermediate+: 3 sets × ${r}`];
  const loaded = ex.requires.length > 0;
  return [`Beginner: 2–3 sets × ${r}`, loaded ? 'Muscle gain: 3–4 sets × 8–12' : `Muscle gain: 3–4 sets × ${r}, close to failure`, ex.type === 'compound' && loaded && !ex.unilateral ? 'Strength: 4–5 sets × 4–6 with a heavier load' : loaded ? 'Endurance: 2–3 sets × 15–20' : 'Progress with slower tempo or a harder variation'];
}

export function FavouriteButton({ id, className }: { id: string; className?: string }) {
  const { data, update } = useData();
  const fav = data.favourites.includes(id);
  return (
    <button
      type="button"
      aria-label={fav ? 'Remove from favourites' : 'Add to favourites'}
      aria-pressed={fav}
      onClick={(e) => {
        e.stopPropagation();
        update((d) => ({ ...d, favourites: fav ? d.favourites.filter((x) => x !== id) : [...d.favourites, id] }));
      }}
      className={cx('grid h-8 w-8 place-items-center rounded-lg transition hover:bg-surface2', fav ? 'text-danger' : 'text-muted', className)}
    >
      <Heart className={cx('h-4 w-4', fav && 'fill-current')} />
    </button>
  );
}

export function ExerciseDetailModal({ exercise, onClose, onSelect }: { exercise: Exercise | null; onClose: () => void; onSelect?: (e: Exercise) => void }) {
  const { data, custom } = useData();
  const [current, setCurrent] = useState<Exercise | null>(null);
  const ex = current ?? exercise;
  const alts = useMemo(() => (ex ? alternatives(ex, { custom, equipment: data.equipment, profile: data.profile }) : []), [ex, custom, data.equipment, data.profile]);
  if (!ex) return null;
  const ok = canPerform(ex.requires, data.equipment);
  const avoided = data.profile ? isAvoided(ex, data.profile) : false;
  const close = () => {
    setCurrent(null);
    onClose();
  };

  return (
    <Modal
      open={!!exercise}
      onClose={close}
      size="lg"
      title={
        <span className="flex items-center gap-2">
          {ex.name}
          <FavouriteButton id={ex.id} />
        </span>
      }
      footer={
        onSelect ? (
          <Button
            onClick={() => {
              onSelect(ex);
              close();
            }}
          >
            Use this exercise
          </Button>
        ) : undefined
      }
    >
      {exerciseImages(ex.id) && <ExerciseDemo exercise={ex} className="mb-6 aspect-[3/2] max-h-[50vh] w-full" />}
      <div className="grid gap-6 md:grid-cols-[220px_1fr]">
        <div className="space-y-3">
          <div className="rounded-2xl bg-gradient-to-b from-surface2 to-surface p-4">
            <BodyMap primary={ex.muscle} secondary={ex.secondary} className="h-48" />
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Badge tone="lime">{MUSCLE_LABEL[ex.muscle]}</Badge>
            {ex.secondary.map((m) => (
              <Badge key={m}>{MUSCLE_LABEL[m]}</Badge>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Badge tone={DIFF_TONE[ex.difficulty]} className="capitalize">
              {ex.difficulty}
            </Badge>
            <Badge className="capitalize">{ex.type}</Badge>
            {ex.unilateral && <Badge tone="info">Unilateral</Badge>}
            {ex.positions?.map((p) => (
              <Badge key={p}>{POSITION_LABEL[p]}</Badge>
            ))}
            {ex.custom && <Badge tone="info">Custom</Badge>}
          </div>
        </div>
        <div className="space-y-5 text-sm">
          {(!ok || avoided) && (
            <div className="flex gap-2 rounded-xl border border-warn/30 bg-warn/10 p-3 text-warn">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{!ok ? "You don't currently have the equipment for this exercise." : 'This exercise conflicts with limitations in your profile.'}</span>
            </div>
          )}
          <section>
            <h4 className="label">Equipment required</h4>
            <div className="flex flex-wrap gap-1.5">
              {ex.requires.length === 0 ? (
                <Badge tone="lime">
                  <Check className="h-3 w-3" /> Bodyweight
                </Badge>
              ) : (
                ex.requires.map((r) => (
                  <Badge key={r} tone={hasReq(r, data.equipment) ? 'lime' : 'neutral'}>
                    {hasReq(r, data.equipment) ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />} {REQ_LABEL[r]}
                  </Badge>
                ))
              )}
            </div>
          </section>
          <section>
            <h4 className="label">How to perform</h4>
            <ol className="space-y-2">
              {ex.instructions.map((s, i) => (
                <li key={i} className="flex gap-3">
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-lime/15 text-[11px] font-bold text-lime">{i + 1}</span>
                  <span className="text-fg/90">{s}</span>
                </li>
              ))}
            </ol>
          </section>
          <section>
            <h4 className="label">Sets & reps</h4>
            <ul className="list-inside list-disc space-y-1 text-fg/90 marker:text-lime">
              {setsRepsAdvice(ex).map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </section>
          <section>
            <h4 className="label">Common mistakes</h4>
            <ul className="space-y-1.5">
              {ex.mistakes.map((m) => (
                <li key={m} className="flex gap-2 text-fg/90">
                  <X className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
                  {m}
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h4 className="label">Alternatives</h4>
            <div className="flex flex-wrap gap-2">
              {alts.map((a) => (
                <button key={a.id} onClick={() => setCurrent(a)} className={cx('chip transition hover:border-lime/60 hover:text-fg', canPerform(a.requires, data.equipment) && 'text-fg')}>
                  {a.name}
                  {!canPerform(a.requires, data.equipment) && <span className="text-[10px] text-muted">(needs equipment)</span>}
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </Modal>
  );
}

/** Searchable exercise chooser. `suggested` are shown first (e.g. alternatives). */
export function ExercisePicker({ open, onClose, onPick, title = 'Choose exercise', suggested = [] }: { open: boolean; onClose: () => void; onPick: (e: Exercise) => void; title?: string; suggested?: Exercise[] }) {
  const { data, custom } = useData();
  const [q, setQ] = useState('');
  const [onlyAvailable, setOnlyAvailable] = useState(true);
  const list = useMemo(() => {
    const ql = q.trim().toLowerCase();
    return allExercises(custom)
      .filter((e) => !onlyAvailable || canPerform(e.requires, data.equipment))
      .filter((e) => !ql || e.name.toLowerCase().includes(ql) || MUSCLE_LABEL[e.muscle].toLowerCase().includes(ql))
      .slice(0, 80);
  }, [q, onlyAvailable, custom, data.equipment]);

  const Row = ({ e }: { e: Exercise }) => (
    <button
      onClick={() => {
        onPick(e);
        onClose();
      }}
      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-surface2"
    >
      <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-surface2">
        <ExerciseThumb exercise={e} className="!p-0.5" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-semibold">{e.name}</div>
        <div className="text-xs text-muted">
          {MUSCLE_LABEL[e.muscle]} · <span className="capitalize">{e.difficulty}</span>
        </div>
      </div>
      {data.profile && isAvoided(e, data.profile) && <Badge tone="warn">Limitation</Badge>}
    </button>
  );

  return (
    <Modal open={open} onClose={onClose} title={title}>
      <div className="relative mb-3">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search exercises or muscles…" className="input pl-9" aria-label="Search exercises" />
      </div>
      <label className="mb-3 flex items-center gap-2 text-xs text-muted">
        <input type="checkbox" checked={onlyAvailable} onChange={(e) => setOnlyAvailable(e.target.checked)} className="accent-[rgb(var(--lime))]" />
        Only show exercises I have equipment for
      </label>
      {suggested.length > 0 && !q && (
        <div className="mb-3">
          <div className="label">Recommended alternatives</div>
          {suggested.map((e) => (
            <Row key={e.id} e={e} />
          ))}
          <div className="label mt-3">All exercises</div>
        </div>
      )}
      <div className="space-y-0.5">
        {list.map((e) => (
          <Row key={e.id} e={e} />
        ))}
        {!list.length && <p className="py-6 text-center text-sm text-muted">No exercises match.</p>}
      </div>
    </Modal>
  );
}
