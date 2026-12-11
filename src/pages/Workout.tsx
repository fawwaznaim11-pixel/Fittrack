import clsx from 'clsx';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Dumbbell,
  Flag,
  Flame,
  Info,
  Minus,
  Pause,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  SkipForward,
  Timer,
  Trash2,
  TrendingUp,
  Trophy,
  Zap,
} from 'lucide-react';
import type { Exercise, PlanDay, SessionExercise, SetLog, WorkoutSession } from '../types';
import { useData } from '../store/data';
import { useToast } from '../store/toast';
import { Badge, Button, Card, CardHeader, EmptyState, Modal, PageHeader, Textarea, useConfirm } from '../components/ui';
import BodyMap from '../components/BodyMap';
import { ExerciseDemo } from '../components/ExerciseDemo';
import { exerciseImages } from '../data/exerciseImages';
import { ExerciseDetailModal, ExercisePicker } from '../components/ExerciseViews';
import WorkoutHistory from '../components/WorkoutHistory';
import { alternatives, getExercise } from '../lib/exerciseDb';
import { estimateMinutes, prescribe, weightGuidance } from '../lib/generator';
import { lastWeight, recommend } from '../lib/progression';
import { finished, prsInSession, sessionTotals } from '../lib/stats';
import { currentWeight, estimateCalories } from '../lib/calculations';
import { todaysDay } from '../lib/plan';
import { rugbyProgramme } from '../lib/rugby';
import { MUSCLE_LABEL } from '../data/exercises';
import { WEEKDAYS, cx, fmtClock, fmtDuration, fmtNum, fmtTarget, uid, weekdayIndex } from '../lib/utils';

// ───────────────────────── Session building ─────────────────────────

function previousSets(sessions: WorkoutSession[], exerciseId: string): SetLog[] {
  const prev = finished(sessions)
    .reverse()
    .find((s) => s.exercises.some((e) => e.exerciseId === exerciseId && !e.skipped && e.sets.some((x) => x.completed)));
  return prev?.exercises.find((e) => e.exerciseId === exerciseId)?.sets.filter((x) => x.completed) ?? [];
}

function buildExercise(ex: Exercise, target: { sets: number; repsMin: number; repsMax: number; restSec: number }, sessions: WorkoutSession[], experience: 'beginner' | 'intermediate' | 'advanced'): SessionExercise {
  const rec = recommend(ex, target, sessions, experience);
  const prev = previousSets(sessions, ex.id);
  const w = rec.suggestedWeight ?? lastWeight(sessions, ex.id);
  const resetReps = rec.type === 'increase_weight' || rec.type === 'deload';
  return {
    id: uid(),
    exerciseId: ex.id,
    repsMin: target.repsMin,
    repsMax: target.repsMax,
    restSec: target.restSec,
    skipped: false,
    pain: false,
    sets: Array.from({ length: target.sets }, (_, i) => ({
      id: uid(),
      weight: w ?? null,
      reps: resetReps ? target.repsMin : (prev[i]?.reps ?? target.repsMin),
      completed: false,
    })),
  };
}

// ───────────────────────── Rest timer ─────────────────────────

function beep() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    [0, 0.25, 0.5].forEach((t, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = i === 2 ? 1046 : 784;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.2);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + t);
      o.stop(ctx.currentTime + t + 0.22);
    });
    setTimeout(() => ctx.close(), 1200);
  } catch {
    /* audio unavailable */
  }
}

function useRestTimer(sound: boolean) {
  const [endAt, setEndAt] = useState<number | null>(null);
  const [pausedMs, setPausedMs] = useState<number | null>(null);
  const [total, setTotal] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (endAt == null) return;
    const t = setInterval(() => {
      const n = Date.now();
      setNow(n);
      if (n >= endAt) {
        setEndAt(null);
        setPausedMs(null);
        setDone(true);
        if (sound) beep();
        navigator.vibrate?.([200, 100, 200]);
      }
    }, 200);
    return () => clearInterval(t);
  }, [endAt, sound]);

  const remaining = endAt != null ? Math.max(0, endAt - now) : (pausedMs ?? 0);
  return {
    remaining,
    total,
    running: endAt != null,
    paused: pausedMs != null,
    done,
    start: useCallback((sec: number) => {
      setTotal(sec * 1000);
      setNow(Date.now());
      setEndAt(Date.now() + sec * 1000);
      setPausedMs(null);
      setDone(false);
    }, []),
    pause: () => {
      if (endAt == null) return;
      setPausedMs(Math.max(0, endAt - Date.now()));
      setEndAt(null);
    },
    resume: () => {
      if (pausedMs == null) return;
      setNow(Date.now());
      setEndAt(Date.now() + pausedMs);
      setPausedMs(null);
    },
    add: (sec: number) => {
      setTotal((t) => Math.max(0, t + sec * 1000));
      if (endAt != null) setEndAt(Math.max(Date.now(), endAt + sec * 1000));
      else if (pausedMs != null) setPausedMs(Math.max(0, pausedMs + sec * 1000));
    },
    stop: () => {
      setEndAt(null);
      setPausedMs(null);
      setDone(false);
    },
  };
}
type RestTimer = ReturnType<typeof useRestTimer>;

function RestTimerPanel({ timer, defaultSec }: { timer: RestTimer; defaultSec: number }) {
  const active = timer.running || timer.paused;
  const pct = timer.total ? (timer.remaining / timer.total) * 100 : 0;
  return (
    <div className={cx('card p-4', active && 'glow')} aria-live="polite">
      <div className="flex items-center gap-4">
        <div className="relative grid h-16 w-16 shrink-0 place-items-center">
          <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90">
            <circle cx="18" cy="18" r="16" fill="none" stroke="rgb(var(--surface2))" strokeWidth="3" />
            <circle cx="18" cy="18" r="16" fill="none" stroke="rgb(var(--lime))" strokeWidth="3" strokeLinecap="round" strokeDasharray={100.5} strokeDashoffset={100.5 * (1 - pct / 100)} className="transition-all duration-200" />
          </svg>
          <Timer className={cx('h-5 w-5', active ? 'text-lime' : 'text-muted')} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-xs text-muted">{timer.done ? 'Rest complete — go!' : active ? (timer.paused ? 'Paused' : 'Resting') : 'Rest timer'}</div>
          <div className="font-display text-3xl font-bold tabular-nums">{fmtClock(active ? timer.remaining / 1000 : defaultSec)}</div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {!active ? (
          <Button size="sm" onClick={() => timer.start(defaultSec)}>
            <Play className="h-3.5 w-3.5 fill-current" /> Start {defaultSec}s
          </Button>
        ) : timer.running ? (
          <Button size="sm" variant="secondary" onClick={timer.pause}>
            <Pause className="h-3.5 w-3.5" /> Pause
          </Button>
        ) : (
          <Button size="sm" onClick={timer.resume}>
            <Play className="h-3.5 w-3.5 fill-current" /> Resume
          </Button>
        )}
        <Button size="sm" variant="secondary" onClick={() => timer.add(-15)} disabled={!active} aria-label="Subtract 15 seconds">
          −15s
        </Button>
        <Button size="sm" variant="secondary" onClick={() => timer.add(15)} disabled={!active} aria-label="Add 15 seconds">
          +15s
        </Button>
        <Button size="sm" variant="ghost" onClick={timer.stop} disabled={!active && !timer.done} aria-label="Reset timer">
          <RotateCcw className="h-3.5 w-3.5" /> Reset
        </Button>
      </div>
    </div>
  );
}

// ───────────────────────── Page ─────────────────────────

export default function WorkoutPage() {
  const { data, active, setActive, custom } = useData();
  const [params, setParams] = useSearchParams();
  const [summaryId, setSummaryId] = useState<string | null>(null);
  const toast = useToast();
  const started = useRef(false);
  const dayParam = params.get('day');
  const rugbyParam = params.get('rugby');

  const start = useCallback(
    (day: PlanDay | null) => {
      const exp = data.profile!.experience;
      const exercises = (day?.exercises ?? [])
        .map((pe) => {
          const ex = getExercise(pe.exerciseId, custom);
          return ex ? buildExercise(ex, pe, data.sessions, exp) : null;
        })
        .filter((x): x is SessionExercise => !!x);
      // Rugby sessions started from the Rugby page aren't plan days, so they don't link to one.
      const planDayId = day && data.plan?.days.some((d) => d.id === day.id) ? day.id : null;
      setActive({ id: uid(), planDayId, title: day?.title ?? 'Quick Workout', startedAt: new Date().toISOString(), endedAt: null, exercises, feedback: null, caloriesEstimate: null });
      setSummaryId(null);
      toast(`${day?.title ?? 'Quick workout'} started — let's go!`);
    },
    [custom, data.profile, data.plan, data.sessions, setActive, toast],
  );

  useEffect(() => {
    if (!dayParam) return;
    if (!active && !started.current) {
      const day = data.plan?.days.find((d) => d.id === dayParam);
      if (day) {
        started.current = true;
        start(day);
      }
    }
    setParams({}, { replace: true });
  }, [dayParam, active, data.plan, start, setParams]);

  useEffect(() => {
    if (!rugbyParam) return;
    const pos = data.settings.rugbyPosition;
    if (!active && !started.current && pos) {
      const day = rugbyProgramme(pos, { custom, equipment: data.equipment, profile: data.profile }).find((d) => d.id === rugbyParam);
      if (day) {
        started.current = true;
        start(day);
      }
    }
    setParams({}, { replace: true });
  }, [rugbyParam, active, data.settings.rugbyPosition, data.equipment, data.profile, custom, start, setParams]);

  if (summaryId) {
    const s = data.sessions.find((x) => x.id === summaryId);
    if (s) return <Summary session={s} onDone={() => setSummaryId(null)} />;
  }
  if (active) return <ActiveWorkout onFinished={setSummaryId} />;
  return <Chooser onStart={start} />;
}

function Chooser({ onStart }: { onStart: (d: PlanDay | null) => void }) {
  const { data, custom } = useData();
  const today = todaysDay(data.plan);
  const days = [...(data.plan?.days ?? [])].sort((a, b) => ((a.weekday - weekdayIndex() + 7) % 7) - ((b.weekday - weekdayIndex() + 7) % 7));
  return (
    <div>
      <PageHeader title="Start Workout" subtitle="Pick a session from your plan or start a quick workout." />
      <div className="grid grid-cols-1 gap-4 [&>*]:min-w-0 lg:grid-cols-[1fr_380px]">
        <div className="space-y-3">
          {!data.plan && <EmptyState icon={<Dumbbell className="h-5 w-5" />} title="No plan yet" description="Generate a plan to get structured sessions, or start an empty workout." action={<Link to="/plan" className="font-semibold text-lime">Go to plan →</Link>} />}
          {days.map((d) => (
            <Card key={d.id} className={cx('flex flex-col gap-4 sm:flex-row sm:items-center', today?.id === d.id && 'glow')}>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-semibold">{d.title}</h3>
                  {today?.id === d.id && <Badge tone="lime">Today</Badge>}
                </div>
                <p className="text-sm text-muted">
                  {WEEKDAYS[d.weekday]} · {d.exercises.length} exercises · ~{estimateMinutes(d, custom)} min
                </p>
                <p className="mt-1 truncate text-xs text-muted">{d.exercises.map((e) => getExercise(e.exerciseId, custom)?.name).filter(Boolean).join(' · ')}</p>
              </div>
              <Button onClick={() => onStart(d)} variant={today?.id === d.id ? 'primary' : 'outline'} disabled={!d.exercises.length}>
                <Play className="h-4 w-4 fill-current" /> Start
              </Button>
            </Card>
          ))}
          <button onClick={() => onStart(null)} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-line/70 py-5 text-sm font-medium text-muted transition hover:border-lime/50 hover:text-lime">
            <Zap className="h-4 w-4" /> Start an empty workout
          </button>
        </div>
        <Card>
          <CardHeader title="Workout history" />
          <WorkoutHistory limit={6} />
        </Card>
      </div>
    </div>
  );
}

// ───────────────────────── Active workout ─────────────────────────

function ActiveWorkout({ onFinished }: { onFinished: (id: string) => void }) {
  const { data, active, setActive, update, custom } = useData();
  const toast = useToast();
  const confirm = useConfirm();
  const s = active!;
  const timer = useRestTimer(data.settings.timerSound);
  const [idx, setIdx] = useState(() => Math.max(0, s.exercises.findIndex((e) => !e.skipped && e.sets.some((x) => !x.completed))));
  const [picker, setPicker] = useState<{ mode: 'add' | 'replace'; suggested: Exercise[] } | null>(null);
  const [detail, setDetail] = useState<Exercise | null>(null);
  const [finishOpen, setFinishOpen] = useState(false);
  const [showHow, setShowHow] = useState(false);
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const cur = s.exercises[Math.min(idx, s.exercises.length - 1)];
  const ex = cur ? getExercise(cur.exerciseId, custom) : undefined;
  const exp = data.profile!.experience;
  const rec = useMemo(() => (ex && cur ? recommend(ex, { sets: cur.sets.length, repsMin: cur.repsMin, repsMax: cur.repsMax, restSec: cur.restSec }, data.sessions, exp) : null), [ex, cur, data.sessions, exp]);
  const prev = useMemo(() => (cur ? previousSets(data.sessions, cur.exerciseId) : []), [cur, data.sessions]);

  const mutEx = (exId: string, fn: (e: SessionExercise) => SessionExercise) => setActive((a) => (a ? { ...a, exercises: a.exercises.map((e) => (e.id === exId ? fn(e) : e)) } : a));
  const mutSet = (exId: string, setId: string, patch: Partial<SetLog>) => mutEx(exId, (e) => ({ ...e, sets: e.sets.map((x) => (x.id === setId ? { ...x, ...patch } : x)) }));

  const toggleSet = (set: SetLog, i: number) => {
    if (!cur) return;
    const completing = !set.completed;
    if (completing && (set.reps == null || set.reps <= 0)) return toast('Enter the reps you completed first', 'error');
    mutSet(cur.id, set.id, { completed: completing });
    if (completing) {
      const last = i === cur.sets.length - 1;
      if (data.settings.autoStartRest && !(last && idx === s.exercises.length - 1)) timer.start(cur.restSec);
      if (last) {
        toast(`${ex?.name ?? 'Exercise'} complete 💪`);
        const next = s.exercises.findIndex((e, j) => j > idx && !e.skipped && e.sets.some((x) => !x.completed));
        if (next >= 0) setTimeout(() => setIdx(next), 400);
      }
    }
  };

  const totals = sessionTotals({ ...s, endedAt: new Date().toISOString() });
  const elapsed = Date.now() - new Date(s.startedAt).getTime();
  const done = s.exercises.filter((e) => e.skipped || e.sets.every((x) => x.completed)).length;

  const finish = (fb: WorkoutSession['feedback']) => {
    const end = new Date();
    const minutes = (end.getTime() - new Date(s.startedAt).getTime()) / 60000;
    const isCond = s.exercises.some((e) => getExercise(e.exerciseId, custom)?.type === 'cardio');
    const bw = currentWeight(data.profile, data.weights) ?? 70;
    const final: WorkoutSession = {
      ...s,
      endedAt: end.toISOString(),
      feedback: fb,
      caloriesEstimate: estimateCalories(bw, Math.min(minutes, 240), isCond ? 6 : 5),
      exercises: s.exercises.map((e) => (!e.skipped && !e.sets.some((x) => x.completed) ? { ...e, skipped: true } : e)),
    };
    update((d) => ({ ...d, sessions: [...d.sessions, final] }));
    setActive(null);
    setFinishOpen(false);
    onFinished(final.id);
  };

  const requestFinish = async () => {
    if (totals.sets === 0) {
      if (await confirm({ title: 'No sets completed', message: 'You haven’t completed any sets. Discard this workout?', confirmLabel: 'Discard', danger: true })) {
        setActive(null);
        toast('Workout discarded', 'info');
      }
      return;
    }
    setFinishOpen(true);
  };

  const pick = (e: Exercise) => {
    if (!picker) return;
    const rx = prescribe(e, data.profile!);
    if (picker.mode === 'add') {
      setActive((a) => (a ? { ...a, exercises: [...a.exercises, buildExercise(e, rx, data.sessions, exp)] } : a));
      setIdx(s.exercises.length);
      toast(`${e.name} added`);
    } else if (cur) {
      const built = buildExercise(e, { ...rx, sets: cur.sets.length }, data.sessions, exp);
      mutEx(cur.id, () => ({ ...built, id: cur.id }));
      toast(`Swapped to ${e.name}`);
    }
  };

  return (
    <div>
      {/* Sticky header */}
      <div className="sticky top-[65px] z-30 -mx-4 mb-5 border-b border-line/70 bg-bg/90 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:top-0 lg:-mx-10 lg:px-10">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-xl font-bold">{s.title}</h1>
            <p className="flex flex-wrap items-center gap-x-3 whitespace-nowrap text-xs text-muted">
              <span className="flex items-center gap-1 font-medium tabular-nums text-fg">
                <Clock className="h-3.5 w-3.5" /> {fmtDuration(elapsed)}
              </span>
              <span>
                {done}/{s.exercises.length} exercises
              </span>
              <span>{totals.sets} sets</span>
              <span>{fmtNum(totals.volume)} kg</span>
            </p>
          </div>
          <div className="flex items-center justify-between gap-2 sm:justify-end">
          <Button
            variant="ghost"
            size="sm"
            onClick={async () => {
              if (await confirm({ title: 'Discard workout?', message: 'All sets logged in this session will be lost.', confirmLabel: 'Discard', danger: true })) {
                setActive(null);
                toast('Workout discarded', 'info');
              }
            }}
          >
            <Trash2 className="h-4 w-4" /> Discard
          </Button>
          <Button onClick={requestFinish}>
            <Flag className="h-4 w-4" /> End workout
          </Button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 [&>*]:min-w-0 lg:grid-cols-[260px_1fr_320px]">
        {/* Exercise list */}
        <div className="order-2 space-y-2 lg:order-1">
          <div className="label">Exercises</div>
          {s.exercises.map((e, i) => {
            const x = getExercise(e.exerciseId, custom);
            const complete = e.sets.length > 0 && e.sets.every((y) => y.completed);
            return (
              <button
                key={e.id}
                onClick={() => setIdx(i)}
                className={cx('flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm transition', i === idx ? 'border-muted/50 bg-surface2' : 'border-line/60 bg-surface hover:border-muted/40')}
              >
                <span className={cx('grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-bold', complete ? 'bg-lime text-onlime' : e.skipped ? 'bg-surface2 text-muted' : 'bg-surface2 text-fg')}>
                  {complete ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : e.skipped ? <SkipForward className="h-3 w-3" /> : i + 1}
                </span>
                <span className={cx('min-w-0 flex-1 truncate font-medium', e.skipped && 'text-muted line-through')}>{x?.name ?? 'Unknown'}</span>
                <span className="text-xs text-muted">
                  {e.sets.filter((y) => y.completed).length}/{e.sets.length}
                </span>
              </button>
            );
          })}
          <Button variant="outline" className="w-full" onClick={() => setPicker({ mode: 'add', suggested: [] })}>
            <Plus className="h-4 w-4" /> Add exercise
          </Button>
        </div>

        {/* Current exercise */}
        <div className="order-1 lg:order-2">
          {!cur || !ex ? (
            <EmptyState icon={<Dumbbell className="h-5 w-5" />} title="No exercises yet" description="Add an exercise to start logging sets." action={<Button onClick={() => setPicker({ mode: 'add', suggested: [] })}>Add exercise</Button>} />
          ) : (
            <Card key={cur.id} className="overflow-hidden p-0">
              {exerciseImages(ex.id) && <ExerciseDemo exercise={ex} className="aspect-[16/10] max-h-72 w-full !rounded-none" />}
              <div className="flex gap-4 p-5">
                <div className={clsx('hidden h-32 w-36 shrink-0 rounded-2xl bg-surface2 p-2', !exerciseImages(ex.id) && 'sm:block')}>
                  <BodyMap primary={ex.muscle} secondary={ex.secondary} className="h-full" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs text-muted">
                        Exercise {idx + 1} of {s.exercises.length}
                      </p>
                      <button onClick={() => setDetail(ex)} className="text-left text-xl font-semibold hover:underline">
                        {ex.name}
                      </button>
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <Badge tone="lime">{MUSCLE_LABEL[ex.muscle]}</Badge>
                    {ex.secondary.slice(0, 2).map((m) => (
                      <Badge key={m}>{MUSCLE_LABEL[m]}</Badge>
                    ))}
                    {cur.skipped && <Badge tone="warn">Skipped</Badge>}
                  </div>
                  <p className="mt-2 text-sm">
                    <span className="font-semibold">
                      {cur.sets.length} × {fmtTarget(cur.repsMin, cur.repsMax, ex.timed)}
                    </span>
                    <span className="text-muted"> · Rest {cur.restSec}s</span>
                  </p>
                  <p className="mt-1 text-xs text-muted">{weightGuidance(ex, cur, exp)}</p>
                </div>
              </div>

              {rec && rec.type !== 'none' && (
                <div className={cx('mx-5 mb-4 flex gap-3 rounded-xl p-3 text-sm', rec.type === 'pain' || rec.type === 'deload' || rec.type === 'hold' ? 'bg-warn/10' : 'bg-lime/10')}>
                  <TrendingUp className={cx('mt-0.5 h-4 w-4 shrink-0', rec.type === 'pain' || rec.type === 'deload' || rec.type === 'hold' ? 'text-warn' : 'text-lime')} />
                  <div>
                    <p className="font-semibold">{rec.title}</p>
                    <p className="text-xs text-muted">{rec.detail}</p>
                    {rec.last && <p className="mt-1 text-xs text-muted">Last time: {rec.last}</p>}
                    {rec.rest && <p className="mt-1 text-xs text-muted">{rec.rest}</p>}
                  </div>
                </div>
              )}

              {/* Sets table */}
              <div className="px-5">
                <div className="grid grid-cols-[32px_1fr_1fr_1fr_44px] gap-2 px-1 pb-2 text-[11px] font-semibold text-muted">
                  <span>Set</span>
                  <span>Previous</span>
                  <span>kg</span>
                  <span>{ex.timed ? 'Sec' : 'Reps'}</span>
                  <span className="text-center">Done</span>
                </div>
                <div className="space-y-1.5">
                  {cur.sets.map((set, i) => (
                    <div key={set.id} className={cx('grid grid-cols-[32px_1fr_1fr_1fr_44px] items-center gap-2 rounded-xl px-1 py-1.5 transition', set.completed && 'bg-lime/10')}>
                      <span className="grid h-7 w-7 place-items-center rounded-lg bg-surface2 text-xs font-bold">{i + 1}</span>
                      <span className="truncate text-xs text-muted">{prev[i] ? `${prev[i].weight ? `${prev[i].weight}×` : ''}${prev[i].reps}` : '—'}</span>
                      <input
                        type="number"
                        inputMode="decimal"
                        step="0.5"
                        min={0}
                        value={set.weight ?? ''}
                        placeholder="BW"
                        onChange={(e) => mutSet(cur.id, set.id, { weight: e.target.value === '' ? null : Math.max(0, parseFloat(e.target.value)) })}
                        className="input h-10 px-2 text-center font-semibold"
                        aria-label={`Set ${i + 1} weight in kg`}
                      />
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        value={set.reps ?? ''}
                        onChange={(e) => mutSet(cur.id, set.id, { reps: e.target.value === '' ? null : Math.max(0, Math.round(+e.target.value)) })}
                        className="input h-10 px-2 text-center font-semibold"
                        aria-label={`Set ${i + 1} ${ex.timed ? 'seconds' : 'reps'}`}
                      />
                      <button
                        onClick={() => toggleSet(set, i)}
                        aria-pressed={set.completed}
                        aria-label={`Mark set ${i + 1} ${set.completed ? 'incomplete' : 'complete'}`}
                        className={cx('grid h-10 w-11 place-items-center rounded-xl transition', set.completed ? 'bg-lime text-onlime' : 'bg-surface2 text-muted hover:text-lime')}
                      >
                        <Check className="h-5 w-5" strokeWidth={3} />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex gap-2">
                  <Button variant="secondary" size="sm" onClick={() => mutEx(cur.id, (e) => ({ ...e, sets: [...e.sets, { id: uid(), weight: e.sets.at(-1)?.weight ?? null, reps: e.sets.at(-1)?.reps ?? e.repsMin, completed: false }] }))}>
                    <Plus className="h-3.5 w-3.5" /> Add set
                  </Button>
                  <Button variant="ghost" size="sm" disabled={cur.sets.length <= 1} onClick={() => mutEx(cur.id, (e) => ({ ...e, sets: e.sets.slice(0, -1) }))}>
                    <Minus className="h-3.5 w-3.5" /> Remove set
                  </Button>
                </div>
              </div>

              <div className="mt-4 border-t border-line/70 p-5">
                <button onClick={() => setShowHow((v) => !v)} className="flex items-center gap-2 text-sm font-semibold text-muted hover:text-fg" aria-expanded={showHow}>
                  <Info className="h-4 w-4" /> {showHow ? 'Hide' : 'Show'} instructions
                </button>
                {showHow && (
                  <ol className="mt-3 list-inside list-decimal space-y-1 text-sm text-fg/90 marker:text-muted">
                    {ex.instructions.map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ol>
                )}
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={() => setPicker({ mode: 'replace', suggested: alternatives(ex, { custom, equipment: data.equipment, profile: data.profile, strict: true }) })}>
                    <Repeat className="h-3.5 w-3.5" /> Replace
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      mutEx(cur.id, (e) => ({ ...e, skipped: !e.skipped }));
                      if (!cur.skipped && idx < s.exercises.length - 1) setIdx(idx + 1);
                    }}
                  >
                    <SkipForward className="h-3.5 w-3.5" /> {cur.skipped ? 'Unskip' : 'Skip'}
                  </Button>
                  <Button variant={cur.pain ? 'danger' : 'outline'} size="sm" onClick={() => mutEx(cur.id, (e) => ({ ...e, pain: !e.pain }))} aria-pressed={cur.pain}>
                    <AlertTriangle className="h-3.5 w-3.5" /> {cur.pain ? 'Pain reported' : 'Report pain'}
                  </Button>
                </div>
                {cur.pain && <p className="mt-2 text-xs text-warn">Stop this exercise if it hurts. Progression will be paused and a pain-free alternative suggested. Seek professional advice if pain persists.</p>}
              </div>
              <div className="flex justify-between border-t border-line/70 px-5 py-3">
                <Button variant="ghost" size="sm" disabled={idx === 0} onClick={() => setIdx(idx - 1)}>
                  <ChevronLeft className="h-4 w-4" /> Previous
                </Button>
                {idx < s.exercises.length - 1 ? (
                  <Button variant="ghost" size="sm" onClick={() => setIdx(idx + 1)}>
                    Next <ChevronRight className="h-4 w-4" />
                  </Button>
                ) : (
                  <Button size="sm" onClick={requestFinish}>
                    <Flag className="h-4 w-4" /> Finish
                  </Button>
                )}
              </div>
            </Card>
          )}
        </div>

        {/* Timer */}
        <div className="order-first space-y-4 lg:order-3">
          <div className="lg:sticky lg:top-28">
            <RestTimerPanel timer={timer} defaultSec={cur?.restSec ?? data.settings.defaultRestSec} />
          </div>
        </div>
      </div>

      <ExercisePicker open={!!picker} onClose={() => setPicker(null)} onPick={pick} title={picker?.mode === 'replace' ? 'Replace exercise' : 'Add exercise'} suggested={picker?.suggested} />
      <ExerciseDetailModal exercise={detail} onClose={() => setDetail(null)} />
      <FinishModal open={finishOpen} onClose={() => setFinishOpen(false)} onFinish={finish} anyPain={s.exercises.some((e) => e.pain)} />
    </div>
  );
}

function Scale({ label, value, onChange, low, high }: { label: string; value: number; onChange: (v: number) => void; low: string; high: string }) {
  return (
    <div>
      <span className="label">{label}</span>
      <div className="flex gap-2">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" aria-pressed={value === n} onClick={() => onChange(n)} className={cx('h-11 flex-1 rounded-xl text-sm font-bold transition', value === n ? 'bg-lime text-onlime' : 'bg-surface2 text-muted hover:text-fg')}>
            {n}
          </button>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-muted">
        <span>{low}</span>
        <span>{high}</span>
      </div>
    </div>
  );
}

function FinishModal({ open, onClose, onFinish, anyPain }: { open: boolean; onClose: () => void; onFinish: (fb: WorkoutSession['feedback']) => void; anyPain: boolean }) {
  const [recovery, setRecovery] = useState(4);
  const [difficulty, setDifficulty] = useState(3);
  const [pain, setPain] = useState(false);
  const [notes, setNotes] = useState('');
  useEffect(() => {
    if (open) setPain(anyPain);
  }, [open, anyPain]);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="How did it go?"
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Keep training
          </Button>
          <Button onClick={() => onFinish({ recovery, difficulty, pain, notes: notes.trim().slice(0, 300) })}>
            <Flag className="h-4 w-4" /> Save workout
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <Scale label="How recovered did you feel?" value={recovery} onChange={setRecovery} low="Exhausted" high="Fresh" />
        <Scale label="How hard was the workout?" value={difficulty} onChange={setDifficulty} low="Easy" high="Couldn't finish" />
        <label className="flex items-start gap-3 rounded-xl bg-surface2/60 p-3 text-sm">
          <input type="checkbox" checked={pain} onChange={(e) => setPain(e.target.checked)} className="mt-0.5 accent-[rgb(var(--lime))]" />
          <span>
            I felt pain (not normal muscle fatigue)
            <span className="block text-xs text-muted">Progression will be paused rather than increased.</span>
          </span>
        </label>
        <Textarea label="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Energy, sleep, anything to remember…" />
      </div>
    </Modal>
  );
}

// ───────────────────────── Summary ─────────────────────────

function Summary({ session, onDone }: { session: WorkoutSession; onDone: () => void }) {
  const { data, custom } = useData();
  const navigate = useNavigate();
  const t = sessionTotals(session);
  const prs = prsInSession(session, data.sessions);
  const stats = [
    { label: 'Duration', value: fmtDuration(t.durationMs), icon: <Clock className="h-4 w-4" /> },
    { label: 'Exercises', value: t.exercisesCompleted, icon: <Dumbbell className="h-4 w-4" /> },
    { label: 'Total sets', value: t.sets, icon: <Check className="h-4 w-4" /> },
    { label: 'Total reps', value: t.reps, icon: <Repeat className="h-4 w-4" /> },
    { label: 'Volume', value: `${fmtNum(t.volume)} kg`, icon: <TrendingUp className="h-4 w-4" /> },
    { label: 'Calories*', value: session.caloriesEstimate ? `~${session.caloriesEstimate}` : '—', icon: <Flame className="h-4 w-4" /> },
  ];
  return (
    <div className="mx-auto max-w-3xl">
      <div className="relative mb-6 overflow-hidden rounded-2xl border border-line/60 bg-surface p-8 text-center">
        <Trophy className="mx-auto mb-3 h-12 w-12 text-lime" />
        <h1 className="text-3xl font-bold">Workout complete!</h1>
        <p className="mt-1 text-muted">{session.title} — great work.</p>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {stats.map((x) => (
          <div key={x.label} className="card p-4">
            <div className="flex items-center justify-between text-xs text-muted">
              {x.label} <span className="text-lime">{x.icon}</span>
            </div>
            <div className="mt-1 font-display text-2xl font-bold">{x.value}</div>
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted">*Calories are a rough MET-based estimate, not a precise measurement.</p>

      <Card className="mt-5">
        <CardHeader title="Personal records" subtitle={prs.length ? `${prs.length} new record${prs.length > 1 ? 's' : ''}` : 'No new records this time'} />
        {prs.length ? (
          <ul className="space-y-2">
            {prs.map((p) => {
              const ex = getExercise(p.exerciseId, custom);
              return (
                <li key={p.exerciseId} className="flex items-center gap-3 rounded-xl bg-surface2 px-3 py-2.5">
                  <Trophy className="h-4 w-4 text-lime" />
                  <span className="flex-1 font-semibold">{ex?.name}</span>
                  <span className="text-sm">
                    {p.kind === 'weight' ? `${p.value} kg` : p.kind === 'e1rm' ? `${p.value} kg est. 1RM` : `${p.value} ${ex?.timed ? 's' : 'reps'}`}
                    {p.previous != null && <span className="text-muted"> (was {p.previous})</span>}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-muted">Consistency builds records — keep showing up.</p>
        )}
      </Card>

      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button variant="secondary" onClick={() => { onDone(); navigate('/progress'); }}>
          View progress
        </Button>
        <Button onClick={() => { onDone(); navigate('/'); }}>
          Back to dashboard
        </Button>
      </div>
    </div>
  );
}
