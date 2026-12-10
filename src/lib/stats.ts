import type { Exercise, PersonalRecord, Profile, WorkoutSession } from '../types';
import { e1rm } from './calculations';
import { getExercise } from './exerciseDb';
import { addDays, parseISODate, startOfWeek, toISODate } from './utils';

export function completedSets(s: WorkoutSession) {
  return s.exercises.flatMap((e) => (e.skipped ? [] : e.sets.filter((x) => x.completed).map((x) => ({ ...x, exerciseId: e.exerciseId }))));
}

export function sessionTotals(s: WorkoutSession) {
  const sets = completedSets(s);
  const volume = sets.reduce((sum, x) => sum + (x.weight ?? 0) * (x.reps ?? 0), 0);
  const reps = sets.reduce((sum, x) => sum + (x.reps ?? 0), 0);
  const exercisesCompleted = s.exercises.filter((e) => !e.skipped && e.sets.some((x) => x.completed)).length;
  const durationMs = s.endedAt ? new Date(s.endedAt).getTime() - new Date(s.startedAt).getTime() : 0;
  return { sets: sets.length, reps, volume: Math.round(volume), exercisesCompleted, durationMs };
}

export const finished = (sessions: WorkoutSession[]) => sessions.filter((s) => s.endedAt).sort((a, b) => a.startedAt.localeCompare(b.startedAt));

/** Best set per exercise (heaviest weight; ties broken by reps). Timed / bodyweight-only sets are tracked by reps. */
export function computePRs(sessions: WorkoutSession[]): PersonalRecord[] {
  const best = new Map<string, PersonalRecord>();
  for (const s of finished(sessions)) {
    for (const ex of s.exercises) {
      if (ex.skipped) continue;
      for (const set of ex.sets) {
        if (!set.completed || !set.reps) continue;
        const w = set.weight ?? 0;
        const cur = best.get(ex.exerciseId);
        const better = !cur || w > cur.weight || (w === cur.weight && set.reps > cur.reps);
        if (better) best.set(ex.exerciseId, { exerciseId: ex.exerciseId, weight: w, reps: set.reps, e1rm: e1rm(w, set.reps), date: s.startedAt.slice(0, 10), sessionId: s.id });
      }
    }
  }
  return [...best.values()].sort((a, b) => b.date.localeCompare(a.date));
}

export interface NewPR {
  exerciseId: string;
  kind: 'weight' | 'reps' | 'e1rm';
  value: number;
  previous: number | null;
}

/** PRs set in `session` compared with all earlier sessions. */
export function prsInSession(session: WorkoutSession, others: WorkoutSession[]): NewPR[] {
  const prior = finished(others).filter((s) => s.id !== session.id && s.startedAt < session.startedAt);
  const out: NewPR[] = [];
  for (const ex of session.exercises) {
    if (ex.skipped) continue;
    const done = ex.sets.filter((x) => x.completed && x.reps);
    if (!done.length) continue;
    const prevSets = prior.flatMap((s) => s.exercises.filter((e) => e.exerciseId === ex.exerciseId && !e.skipped).flatMap((e) => e.sets.filter((x) => x.completed && x.reps)));
    const maxW = Math.max(...done.map((x) => x.weight ?? 0));
    if (maxW > 0) {
      const prevW = prevSets.length ? Math.max(...prevSets.map((x) => x.weight ?? 0)) : null;
      if (prevW == null || maxW > prevW) {
        out.push({ exerciseId: ex.exerciseId, kind: 'weight', value: maxW, previous: prevW });
        continue;
      }
      const best1rm = Math.max(...done.map((x) => e1rm(x.weight ?? 0, x.reps ?? 0)));
      const prev1rm = Math.max(...prevSets.map((x) => e1rm(x.weight ?? 0, x.reps ?? 0)));
      if (best1rm > prev1rm) out.push({ exerciseId: ex.exerciseId, kind: 'e1rm', value: best1rm, previous: prev1rm });
    } else {
      const maxR = Math.max(...done.map((x) => x.reps ?? 0));
      const prevR = prevSets.filter((x) => !x.weight).map((x) => x.reps ?? 0);
      if (!prevR.length || maxR > Math.max(...prevR)) out.push({ exerciseId: ex.exerciseId, kind: 'reps', value: maxR, previous: prevR.length ? Math.max(...prevR) : null });
    }
  }
  return out;
}

/** Strength history for one exercise: best e1RM and top weight per session. */
export function exerciseHistory(sessions: WorkoutSession[], exerciseId: string) {
  return finished(sessions)
    .map((s) => {
      const sets = s.exercises.filter((e) => e.exerciseId === exerciseId && !e.skipped).flatMap((e) => e.sets.filter((x) => x.completed && x.reps));
      if (!sets.length) return null;
      return {
        date: s.startedAt.slice(0, 10),
        topWeight: Math.max(...sets.map((x) => x.weight ?? 0)),
        bestE1rm: Math.max(...sets.map((x) => e1rm(x.weight ?? 0, x.reps ?? 0))),
        maxReps: Math.max(...sets.map((x) => x.reps ?? 0)),
        volume: sets.reduce((a, x) => a + (x.weight ?? 0) * (x.reps ?? 0), 0),
      };
    })
    .filter((x): x is NonNullable<typeof x> => !!x);
}

/** Exercises the user has logged, most frequent first. */
export function loggedExercises(sessions: WorkoutSession[], custom: Exercise[]): Exercise[] {
  const count = new Map<string, number>();
  for (const s of finished(sessions)) for (const e of s.exercises) if (e.sets.some((x) => x.completed)) count.set(e.exerciseId, (count.get(e.exerciseId) ?? 0) + 1);
  return [...count.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => getExercise(id, custom))
    .filter((e): e is Exercise => !!e);
}

// ───────────────────────── Time ranges ─────────────────────────

export type RangeKey = '1w' | '1m' | '3m' | '6m' | '1y';
export const RANGES: { key: RangeKey; label: string; days: number }[] = [
  { key: '1w', label: 'Week', days: 7 },
  { key: '1m', label: 'Month', days: 30 },
  { key: '3m', label: '3 Months', days: 91 },
  { key: '6m', label: '6 Months', days: 182 },
  { key: '1y', label: 'Year', days: 365 },
];

export function rangeStart(key: RangeKey): string {
  const days = RANGES.find((r) => r.key === key)!.days;
  return toISODate(addDays(new Date(), -(days - 1)));
}

export interface Bucket {
  key: string;
  label: string;
  start: string;
  end: string;
}

/** Day buckets for week/month, weekly for 3m/6m, monthly for a year. */
export function buckets(key: RangeKey): Bucket[] {
  const today = new Date();
  const out: Bucket[] = [];
  if (key === '1w' || key === '1m') {
    const n = key === '1w' ? 7 : 30;
    for (let i = n - 1; i >= 0; i--) {
      const d = addDays(today, -i);
      const iso = toISODate(d);
      out.push({ key: iso, start: iso, end: iso, label: d.toLocaleDateString(undefined, key === '1w' ? { weekday: 'short' } : { day: 'numeric', month: 'short' }) });
    }
  } else if (key === '3m' || key === '6m') {
    const n = key === '3m' ? 13 : 26;
    const sow = startOfWeek(today);
    for (let i = n - 1; i >= 0; i--) {
      const s = addDays(sow, -7 * i);
      out.push({ key: toISODate(s), start: toISODate(s), end: toISODate(addDays(s, 6)), label: s.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) });
    }
  } else {
    for (let i = 11; i >= 0; i--) {
      const s = new Date(today.getFullYear(), today.getMonth() - i, 1);
      const e = new Date(s.getFullYear(), s.getMonth() + 1, 0);
      out.push({ key: toISODate(s), start: toISODate(s), end: toISODate(e), label: s.toLocaleDateString(undefined, { month: 'short' }) });
    }
  }
  return out;
}

export function activitySeries(sessions: WorkoutSession[], key: RangeKey) {
  const fin = finished(sessions);
  return buckets(key).map((b) => {
    const inB = fin.filter((s) => {
      const d = toISODate(new Date(s.startedAt));
      return d >= b.start && d <= b.end;
    });
    const t = inB.map(sessionTotals);
    return {
      label: b.label,
      workouts: inB.length,
      sets: t.reduce((a, x) => a + x.sets, 0),
      volume: t.reduce((a, x) => a + x.volume, 0),
      minutes: Math.round(t.reduce((a, x) => a + x.durationMs, 0) / 60000),
    };
  });
}

// ───────────────────────── Streaks ─────────────────────────

/** Consecutive weeks (Mon–Sun) with at least one workout. The current week counts only once trained. */
export function weeklyStreak(sessions: WorkoutSession[]): { current: number; longest: number } {
  const weeks = new Set(finished(sessions).map((s) => toISODate(startOfWeek(new Date(s.startedAt)))));
  if (!weeks.size) return { current: 0, longest: 0 };
  let current = 0;
  let cursor = startOfWeek(new Date());
  if (!weeks.has(toISODate(cursor))) cursor = addDays(cursor, -7);
  while (weeks.has(toISODate(cursor))) {
    current++;
    cursor = addDays(cursor, -7);
  }
  const sorted = [...weeks].sort();
  let longest = 1;
  let run = 1;
  for (let i = 1; i < sorted.length; i++) {
    const diff = Math.round((parseISODate(sorted[i]).getTime() - parseISODate(sorted[i - 1]).getTime()) / 86400000);
    run = diff === 7 ? run + 1 : 1;
    longest = Math.max(longest, run);
  }
  return { current, longest: Math.max(longest, current) };
}

export function workoutsThisWeek(sessions: WorkoutSession[]): WorkoutSession[] {
  const sow = toISODate(startOfWeek());
  return finished(sessions).filter((s) => toISODate(new Date(s.startedAt)) >= sow);
}

// ───────────────────────── Recovery ─────────────────────────

export interface Reminder {
  tone: 'lime' | 'warn' | 'info';
  title: string;
  body: string;
}

export function recoveryReminder(sessions: WorkoutSession[], profile: Profile | null, todayIsTraining: boolean): Reminder {
  const fin = finished(sessions);
  const last = fin.at(-1);
  if (last?.feedback?.pain) {
    return { tone: 'warn', title: 'You reported pain last session', body: 'Progression is paused for affected exercises. Choose pain-free alternatives and consider speaking with a qualified health professional if it persists.' };
  }
  if (last?.feedback && last.feedback.recovery <= 2) {
    return { tone: 'warn', title: 'Recovery looked low', body: 'Keep loads the same next session, prioritise 7–9 hours of sleep, hydration and protein. A lighter day is perfectly fine.' };
  }
  const days = new Set(fin.map((s) => toISODate(new Date(s.startedAt))));
  let consecutive = 0;
  for (let i = 0; i < 7; i++) {
    if (days.has(toISODate(addDays(new Date(), -i)))) consecutive++;
    else if (i > 0) break;
  }
  if (consecutive >= 3) return { tone: 'warn', title: `${consecutive} days in a row`, body: 'Great consistency! Muscles grow during recovery — schedule a rest or mobility day soon.' };
  const last7 = fin.filter((s) => new Date(s.startedAt) >= addDays(new Date(), -7)).length;
  if (profile && last7 > profile.daysPerWeek + 1) return { tone: 'warn', title: 'Above your planned volume', body: `You trained ${last7} times in the past 7 days vs. ${profile.daysPerWeek} planned. Watch for fatigue and soreness.` };
  if (!todayIsTraining) return { tone: 'info', title: 'Rest day', body: 'Light walking, stretching or foam rolling can help recovery. Enjoy the day off.' };
  return { tone: 'lime', title: 'Recovered and ready', body: 'Warm up properly, focus on quality reps and stop any exercise that causes sharp pain.' };
}
