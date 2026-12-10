import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  Clock,
  Flame,
  Info,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Repeat,
  RotateCcw,
  Snowflake,
  Sparkles,
  Trash2,
  TrendingUp,
  Wand2,
} from 'lucide-react';
import type { DayFocus, Exercise, PlanDay, PlanExercise, SplitId, WorkoutPlan } from '../types';
import { useData } from '../store/data';
import { useToast } from '../store/toast';
import { Badge, Button, Card, EmptyState, Input, Modal, PageHeader, Select, Stepper, useConfirm } from '../components/ui';
import { ExerciseDetailModal, ExercisePicker } from '../components/ExerciseViews';
import CustomExerciseForm from '../components/CustomExerciseForm';
import { FOCUS_TITLE, SPLIT_INFO, availableSplits, estimateMinutes, generatePlan, prescribe, regenerateDay, weightGuidance } from '../lib/generator';
import { alternatives, getExercise } from '../lib/exerciseDb';
import { recommend } from '../lib/progression';
import { MUSCLE_LABEL } from '../data/exercises';
import { WEEKDAYS, WEEKDAYS_SHORT, cx, fmtTarget, uid, weekdayIndex } from '../lib/utils';

type PickerState = { dayId: string; replaceId?: string; suggested: Exercise[] } | null;

export default function PlanPage() {
  const { data, update, custom } = useData();
  const toast = useToast();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const plan = data.plan;
  const p = data.profile!;
  const [picker, setPicker] = useState<PickerState>(null);
  const [detail, setDetail] = useState<Exercise | null>(null);
  const [customFor, setCustomFor] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ dayId: string; pe: PlanExercise } | null>(null);
  const [addDayOpen, setAddDayOpen] = useState(false);

  const ctx = { profile: p, equipment: data.equipment, custom };

  const setPlan = (fn: (pl: WorkoutPlan) => WorkoutPlan) => update((d) => (d.plan ? { ...d, plan: { ...fn(d.plan), updatedAt: new Date().toISOString() } } : d));
  const setDay = (dayId: string, fn: (d: PlanDay) => PlanDay) => setPlan((pl) => ({ ...pl, days: pl.days.map((d) => (d.id === dayId ? fn(d) : d)) }));

  const generate = async () => {
    if (plan && !(await confirm({ title: 'Generate a new routine?', message: 'Your current plan and any edits will be replaced. Workout history is kept.', confirmLabel: 'Generate' }))) return;
    update((d) => ({ ...d, plan: generatePlan(ctx) }));
    toast('New routine generated');
  };

  const reset = async () => {
    if (!(await confirm({ title: 'Reset workout schedule?', message: 'This removes your current plan. You can generate a fresh one afterwards. Workout history is kept.', confirmLabel: 'Reset', danger: true }))) return;
    update((d) => ({ ...d, plan: null }));
    toast('Schedule reset', 'info');
  };

  const changeSplit = (v: string) => {
    const profile = { ...p, splitPreference: v as SplitId | 'auto' };
    update((d) => ({ ...d, profile, plan: generatePlan({ ...ctx, profile }) }));
    toast(`Plan rebuilt with ${v === 'auto' ? 'the recommended split' : SPLIT_INFO[v as SplitId].name}`);
  };

  const pickExercise = (ex: Exercise) => {
    if (!picker) return;
    const rx = prescribe(ex, p);
    if (picker.replaceId) {
      setDay(picker.dayId, (d) => ({ ...d, exercises: d.exercises.map((e) => (e.id === picker.replaceId ? { ...e, exerciseId: ex.id, ...rx } : e)) }));
      toast(`Replaced with ${ex.name}`);
    } else {
      setDay(picker.dayId, (d) => ({ ...d, exercises: [...d.exercises, { id: uid(), exerciseId: ex.id, ...rx, notes: '' }] }));
      toast(`${ex.name} added`);
    }
  };

  const saveCustom = (ex: Exercise) => {
    const dayId = customFor;
    update((d) => {
      const next = { ...d, customExercises: [...d.customExercises, ex] };
      if (dayId && next.plan) {
        next.plan = { ...next.plan, days: next.plan.days.map((day) => (day.id === dayId ? { ...day, exercises: [...day.exercises, { id: uid(), exerciseId: ex.id, ...prescribe(ex, p), notes: '' }] } : day)) };
      }
      return next;
    });
    toast(`${ex.name} created`);
  };

  const sortedDays = useMemo(() => (plan ? [...plan.days].sort((a, b) => a.weekday - b.weekday) : []), [plan]);
  const freeWeekdays = [0, 1, 2, 3, 4, 5, 6].filter((w) => !plan?.days.some((d) => d.weekday === w));

  if (!plan) {
    return (
      <>
        <PageHeader title="My Workout Plan" subtitle="Your personalised weekly routine" />
        <EmptyState
          icon={<Wand2 className="h-5 w-5" />}
          title="No active plan"
          description="Generate a routine tailored to your goal, experience, schedule, equipment and limitations."
          action={
            <Button size="lg" onClick={generate}>
              <Sparkles className="h-4 w-4" /> Generate my plan
            </Button>
          }
        />
      </>
    );
  }

  return (
    <div>
      <PageHeader
        title="My Workout Plan"
        subtitle={plan.name}
        action={
          <>
            <Button variant="secondary" onClick={reset}>
              <RotateCcw className="h-4 w-4" /> Reset
            </Button>
            <Button onClick={generate}>
              <RefreshCw className="h-4 w-4" /> New routine
            </Button>
          </>
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 [&>*]:min-w-0 lg:grid-cols-[1fr_320px]">
        <Card>
          <div className="flex gap-3">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
            <div className="space-y-1 text-sm">
              <p className="font-semibold">Why this plan?</p>
              <p className="text-muted">{plan.rationale}</p>
            </div>
          </div>
          <div className="mt-5 grid grid-cols-7 gap-1.5">
            {WEEKDAYS_SHORT.map((w, i) => {
              const day = plan.days.find((d) => d.weekday === i);
              const isToday = weekdayIndex() === i;
              return (
                <a
                  key={w}
                  href={day ? `#day-${day.id}` : undefined}
                  className={cx('rounded-xl border px-1 py-2.5 text-center transition', day ? 'border-line bg-surface2 hover:border-muted/50' : 'border-transparent', isToday && 'ring-1 ring-lime/70')}
                >
                  <div className="text-[11px] font-medium text-muted">{w}</div>
                  <div className={cx('mt-1 hidden truncate text-[11px] font-medium sm:block', day ? 'text-fg' : 'text-muted')}>{day ? day.title.replace(' Day', '').replace('Body ', '') : 'Rest'}</div>
                  <div className={cx('mx-auto mt-1.5 h-1.5 w-1.5 rounded-full sm:hidden', day ? 'bg-fg/80' : 'bg-line')} aria-label={day ? day.title : 'Rest'} />
                </a>
              );
            })}
          </div>
        </Card>
        <Card>
          <Select label="Training split" value={p.splitPreference} onChange={(e) => changeSplit(e.target.value)}>
            <option value="auto">Recommended for me (auto)</option>
            {availableSplits(p.experience).map((s) => (
              <option key={s} value={s}>
                {SPLIT_INFO[s].name}
              </option>
            ))}
          </Select>
          <p className="mt-2 text-xs text-muted">{SPLIT_INFO[plan.split].description}</p>
          <p className="mt-2 text-xs text-muted">Only splits suited to your {p.experience} level are offered. Changes save automatically.</p>
        </Card>
      </div>

      <div className="space-y-4">
        {sortedDays.map((day) => (
          <DayCard
            key={day.id}
            day={day}
            onStart={() => navigate(`/workout?day=${day.id}`)}
            onRegenerate={() => {
              update((d) => (d.plan ? { ...d, plan: regenerateDay(d.plan, day.id, ctx) } : d));
              toast(`${day.title} regenerated`);
            }}
            onDelete={async () => {
              if (await confirm({ title: `Remove ${day.title}?`, message: `${WEEKDAYS[day.weekday]} becomes a rest day.`, confirmLabel: 'Remove', danger: true })) {
                setPlan((pl) => ({ ...pl, days: pl.days.filter((d) => d.id !== day.id) }));
              }
            }}
            onRename={(title) => setDay(day.id, (d) => ({ ...d, title }))}
            onMove={(weekday) => {
              if (plan.days.some((d) => d.weekday === weekday && d.id !== day.id)) return toast(`${WEEKDAYS[weekday]} already has a workout`, 'error');
              setDay(day.id, (d) => ({ ...d, weekday }));
            }}
            onAdd={() => setPicker({ dayId: day.id, suggested: [] })}
            onAddCustom={() => setCustomFor(day.id)}
            onReplace={(pe) => {
              const ex = getExercise(pe.exerciseId, custom);
              setPicker({ dayId: day.id, replaceId: pe.id, suggested: ex ? alternatives(ex, { ...ctx, strict: true }) : [] });
            }}
            onEdit={(pe) => setEditing({ dayId: day.id, pe })}
            onRemove={(peId) => setDay(day.id, (d) => ({ ...d, exercises: d.exercises.filter((e) => e.id !== peId) }))}
            onReorder={(peId, dir) =>
              setDay(day.id, (d) => {
                const i = d.exercises.findIndex((e) => e.id === peId);
                const j = i + dir;
                if (j < 0 || j >= d.exercises.length) return d;
                const ex = [...d.exercises];
                [ex[i], ex[j]] = [ex[j], ex[i]];
                return { ...d, exercises: ex };
              })
            }
            onShow={setDetail}
          />
        ))}
        {freeWeekdays.length > 0 && (
          <button onClick={() => setAddDayOpen(true)} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-line/70 py-5 text-sm font-medium text-muted transition hover:border-lime/50 hover:text-lime">
            <Plus className="h-4 w-4" /> Add a training day
          </button>
        )}
      </div>

      <ExercisePicker open={!!picker} onClose={() => setPicker(null)} onPick={pickExercise} title={picker?.replaceId ? 'Replace exercise' : 'Add exercise'} suggested={picker?.suggested} />
      <ExerciseDetailModal exercise={detail} onClose={() => setDetail(null)} />
      <CustomExerciseForm open={!!customFor} onClose={() => setCustomFor(null)} onSave={saveCustom} />
      {editing && (
        <EditExerciseModal
          pe={editing.pe}
          timed={!!getExercise(editing.pe.exerciseId, custom)?.timed}
          onClose={() => setEditing(null)}
          onSave={(pe) => {
            setDay(editing.dayId, (d) => ({ ...d, exercises: d.exercises.map((e) => (e.id === pe.id ? pe : e)) }));
            setEditing(null);
            toast('Exercise updated');
          }}
        />
      )}
      <AddDayModal
        open={addDayOpen}
        free={freeWeekdays}
        onClose={() => setAddDayOpen(false)}
        onAdd={(weekday, focus) => {
          update((d) => {
            if (!d.plan) return d;
            const tmp = regenerateDay({ ...d.plan, days: [...d.plan.days, { id: 'tmp', weekday, title: FOCUS_TITLE[focus], focus, exercises: [], warmup: [], cooldown: [] }] }, 'tmp', ctx);
            const added = tmp.days.find((x) => x.id === 'tmp')!;
            return { ...d, plan: { ...d.plan, updatedAt: new Date().toISOString(), days: [...d.plan.days, { ...added, id: uid() }] } };
          });
          setAddDayOpen(false);
          toast(`${FOCUS_TITLE[focus]} added on ${WEEKDAYS[weekday]}`);
        }}
      />
    </div>
  );
}

function DayCard(props: {
  day: PlanDay;
  onStart: () => void;
  onRegenerate: () => void;
  onDelete: () => void;
  onRename: (t: string) => void;
  onMove: (w: number) => void;
  onAdd: () => void;
  onAddCustom: () => void;
  onReplace: (pe: PlanExercise) => void;
  onEdit: (pe: PlanExercise) => void;
  onRemove: (id: string) => void;
  onReorder: (id: string, dir: -1 | 1) => void;
  onShow: (e: Exercise) => void;
}) {
  const { day } = props;
  const { data, custom } = useData();
  const [open, setOpen] = useState(day.weekday === weekdayIndex() || data.plan!.days.length <= 3);
  const [showPrep, setShowPrep] = useState(false);
  const [editTitle, setEditTitle] = useState(false);
  const [title, setTitle] = useState(day.title);
  const mins = estimateMinutes(day, custom);
  const isToday = day.weekday === weekdayIndex();

  return (
    <Card id={`day-${day.id}`} className={cx('scroll-mt-24 p-0', isToday && 'border-muted/40')}>
      <div className="flex flex-wrap items-center gap-3 p-5">
        <button onClick={() => setOpen((o) => !o)} className="flex min-w-0 flex-1 items-center gap-4 text-left" aria-expanded={open}>
          <div className="grid w-9 shrink-0 text-center">
            <span className="text-xs font-medium text-muted">{WEEKDAYS_SHORT[day.weekday]}</span>
          </div>
          <div className="min-w-0">
            {editTitle ? null : (
              <h3 className="flex items-center gap-2 truncate text-lg font-semibold">
                {day.title} {isToday && <Badge tone="lime">Today</Badge>}
              </h3>
            )}
            <p className="flex items-center gap-1.5 text-xs text-muted">
              <Clock className="h-3 w-3" /> ~{mins} min · {day.exercises.length} exercises · {day.exercises.reduce((a, e) => a + e.sets, 0)} sets
            </p>
          </div>
          <ChevronDown className={cx('ml-auto h-5 w-5 shrink-0 text-muted transition', open && 'rotate-180')} />
        </button>
        {editTitle && (
          <form
            className="flex w-full gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (title.trim()) props.onRename(title.trim().slice(0, 40));
              setEditTitle(false);
            }}
          >
            <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} className="input" aria-label="Day title" maxLength={40} />
            <Button type="submit" size="md">
              Save
            </Button>
          </form>
        )}
        <Button onClick={props.onStart} size="md" variant={isToday ? 'primary' : 'secondary'}>
          <Play className="h-4 w-4 fill-current" /> Start
        </Button>
      </div>

      {open && (
        <div className="border-t border-line/70 px-5 pb-5 pt-4">
          <div className="mb-4 flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={props.onRegenerate}>
              <RefreshCw className="h-3.5 w-3.5" /> Regenerate day
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setEditTitle((v) => !v)}>
              <Pencil className="h-3.5 w-3.5" /> Rename
            </Button>
            <select value={day.weekday} onChange={(e) => props.onMove(+e.target.value)} className="h-8 rounded-xl border-0 bg-surface2 px-3 text-xs font-semibold text-fg" aria-label="Move to weekday">
              {WEEKDAYS.map((w, i) => (
                <option key={w} value={i}>
                  Move to {w}
                </option>
              ))}
            </select>
            <Button variant="secondary" size="sm" onClick={() => setShowPrep((v) => !v)}>
              <Flame className="h-3.5 w-3.5" /> Warm-up & cool-down
            </Button>
            <Button variant="danger" size="sm" onClick={props.onDelete} className="ml-auto">
              <Trash2 className="h-3.5 w-3.5" /> Remove day
            </Button>
          </div>

          {showPrep && (
            <div className="mb-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-surface2/60 p-4">
                <p className="mb-2 flex items-center gap-2 text-sm font-semibold">
                  <Flame className="h-4 w-4 text-warn" /> Warm-up (5–8 min)
                </p>
                <ul className="list-inside list-disc space-y-1 text-sm text-muted">
                  {day.warmup.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl bg-surface2/60 p-4">
                <p className="mb-2 flex items-center gap-2 text-sm font-semibold">
                  <Snowflake className="h-4 w-4 text-info" /> Cool-down (5 min)
                </p>
                <ul className="list-inside list-disc space-y-1 text-sm text-muted">
                  {day.cooldown.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {day.exercises.length === 0 ? (
            <EmptyState icon={<Plus className="h-5 w-5" />} title="No exercises" description="Add exercises or regenerate this day." />
          ) : (
            <ol className="space-y-2">
              {day.exercises.map((pe, i) => {
                const ex = getExercise(pe.exerciseId, custom);
                if (!ex)
                  return (
                    <li key={pe.id} className="flex items-center justify-between rounded-xl bg-surface2/60 p-3 text-sm text-muted">
                      Exercise no longer exists
                      <Button size="sm" variant="danger" onClick={() => props.onRemove(pe.id)}>
                        Remove
                      </Button>
                    </li>
                  );
                const rec = recommend(ex, pe, data.sessions, data.profile!.experience);
                return (
                  <li key={pe.id} className="rounded-xl border border-line/60 bg-surface2/40 p-3.5">
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-surface2 text-xs font-bold text-muted">{i + 1}</span>
                      <div className="min-w-0 flex-1">
                        <button onClick={() => props.onShow(ex)} className="text-left font-medium hover:underline">
                          {ex.name}
                        </button>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                          <Badge tone="lime">{MUSCLE_LABEL[ex.muscle]}</Badge>
                          <span className="font-semibold text-fg">
                            {pe.sets} × {fmtTarget(pe.repsMin, pe.repsMax, ex.timed)}
                          </span>
                          <span>· Rest {pe.restSec}s</span>
                          <span className="capitalize">· {ex.difficulty}</span>
                        </div>
                        <p className="mt-1.5 text-xs text-muted">{weightGuidance(ex, pe, data.profile!.experience)}</p>
                        {rec.type !== 'none' && (
                          <p className={cx('mt-1.5 flex items-center gap-1.5 text-xs font-medium', rec.type === 'pain' || rec.type === 'deload' ? 'text-warn' : 'text-lime')}>
                            <TrendingUp className="h-3.5 w-3.5" /> {rec.title}
                            {rec.last && <span className="font-normal text-muted">· Last: {rec.last}</span>}
                          </p>
                        )}
                        {pe.notes && <p className="mt-1 text-xs italic text-muted">“{pe.notes}”</p>}
                      </div>
                      <div className="flex shrink-0 flex-col gap-1 sm:flex-row">
                        <Button variant="ghost" size="icon" aria-label="Move up" onClick={() => props.onReorder(pe.id, -1)} disabled={i === 0}>
                          <ArrowUp className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" aria-label="Move down" onClick={() => props.onReorder(pe.id, 1)} disabled={i === day.exercises.length - 1}>
                          <ArrowDown className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2 pl-10">
                      <Button variant="outline" size="sm" onClick={() => props.onEdit(pe)}>
                        <Pencil className="h-3.5 w-3.5" /> Sets & reps
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => props.onReplace(pe)}>
                        <Repeat className="h-3.5 w-3.5" /> Replace
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => props.onRemove(pe.id)} aria-label={`Remove ${ex.name}`}>
                        <Trash2 className="h-3.5 w-3.5" /> Remove
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={props.onAdd}>
              <Plus className="h-3.5 w-3.5" /> Add exercise
            </Button>
            <Button variant="ghost" size="sm" onClick={props.onAddCustom}>
              <Sparkles className="h-3.5 w-3.5" /> Create custom exercise
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}

function EditExerciseModal({ pe, timed, onClose, onSave }: { pe: PlanExercise; timed: boolean; onClose: () => void; onSave: (pe: PlanExercise) => void }) {
  const [v, setV] = useState(pe);
  const err = v.repsMin > v.repsMax ? 'Minimum must not exceed maximum.' : null;
  return (
    <Modal
      open
      onClose={onClose}
      title="Edit sets & reps"
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => !err && onSave(v)} disabled={!!err}>
            Save
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-4">
        <Stepper label="Sets" value={v.sets} min={1} max={10} onChange={(sets) => setV({ ...v, sets })} />
        <Stepper label="Rest (sec)" value={v.restSec} min={15} max={600} step={15} onChange={(restSec) => setV({ ...v, restSec })} />
        <Stepper label={timed ? 'Min seconds' : 'Min reps'} value={v.repsMin} min={1} max={timed ? 3600 : 100} step={timed ? 5 : 1} onChange={(repsMin) => setV({ ...v, repsMin })} />
        <Stepper label={timed ? 'Max seconds' : 'Max reps'} value={v.repsMax} min={1} max={timed ? 3600 : 100} step={timed ? 5 : 1} onChange={(repsMax) => setV({ ...v, repsMax })} />
        <Input label="Notes" className="col-span-2" value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value.slice(0, 120) })} placeholder="e.g. use the blue band" />
      </div>
      {err && <p className="mt-3 text-sm text-danger">{err}</p>}
    </Modal>
  );
}

const ADDABLE: DayFocus[] = ['full_a', 'upper', 'lower', 'push', 'pull', 'legs', 'conditioning'];

function AddDayModal({ open, free, onClose, onAdd }: { open: boolean; free: number[]; onClose: () => void; onAdd: (weekday: number, focus: DayFocus) => void }) {
  const [weekday, setWeekday] = useState<number | null>(null);
  const [focus, setFocus] = useState<DayFocus>('full_a');
  const wd = weekday ?? free[0];
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add a training day"
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => wd != null && onAdd(wd, focus)}>Add day</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Select label="Weekday" value={wd} onChange={(e) => setWeekday(+e.target.value)}>
          {free.map((w) => (
            <option key={w} value={w}>
              {WEEKDAYS[w]}
            </option>
          ))}
        </Select>
        <Select label="Workout type" value={focus} onChange={(e) => setFocus(e.target.value as DayFocus)}>
          {ADDABLE.map((f) => (
            <option key={f} value={f}>
              {FOCUS_TITLE[f]}
            </option>
          ))}
        </Select>
        <p className="text-xs text-muted">Exercises are generated automatically from your equipment — edit them afterwards. Make sure you still keep rest days for recovery.</p>
      </div>
    </Modal>
  );
}
