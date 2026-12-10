import type { Exercise, Experience, SessionExercise, WorkoutSession } from '../types';
import { finished } from './stats';
import { round1 } from './utils';

export type RecType = 'none' | 'increase_weight' | 'add_reps' | 'add_set' | 'harder_variation' | 'add_time' | 'hold' | 'deload' | 'pain';

export interface Recommendation {
  type: RecType;
  title: string;
  detail: string;
  suggestedWeight?: number | null;
  rest?: string;
  last?: string;
}

interface Target {
  sets: number;
  repsMin: number;
  repsMax: number;
  restSec: number;
}

const LOWER = new Set(['quads', 'hamstrings', 'glutes', 'calves']);

/** Sensible load jump: ~2.5–5% rounded to typical plate/dumbbell increments. */
export function nextWeight(ex: Exercise, w: number): number {
  const lowerCompound = LOWER.has(ex.muscle) && ex.type === 'compound';
  const isBarbell = ex.requires.includes('bb');
  const pct = lowerCompound ? 0.05 : 0.035;
  let inc = w * pct;
  const step = isBarbell ? 2.5 : 1;
  inc = Math.max(step, Math.round(inc / step) * step);
  if (!lowerCompound && isBarbell) inc = Math.min(inc, 2.5);
  return round1(w + inc);
}

function summarize(se: SessionExercise, timed?: boolean): string {
  const done = se.sets.filter((s) => s.completed);
  if (!done.length) return 'No completed sets';
  const reps = done.map((s) => s.reps ?? 0);
  const weights = done.map((s) => s.weight ?? 0);
  const allSameReps = reps.every((r) => r === reps[0]);
  const maxW = Math.max(...weights);
  const unit = timed ? 's' : '';
  const repStr = allSameReps ? `${done.length} × ${reps[0]}${unit}` : `${done.length} sets (${reps.join(unit + ', ')}${unit})`;
  return maxW > 0 ? `${repStr} @ ${maxW} kg` : repStr;
}

/** History of this exercise in finished sessions, newest first. */
function history(sessions: WorkoutSession[], exerciseId: string) {
  return finished(sessions)
    .reverse()
    .map((s) => ({ s, se: s.exercises.find((e) => e.exerciseId === exerciseId && !e.skipped && e.sets.some((x) => x.completed)) }))
    .filter((x): x is { s: WorkoutSession; se: SessionExercise } => !!x.se);
}

export function recommend(ex: Exercise, target: Target, sessions: WorkoutSession[], experience: Experience): Recommendation {
  const h = history(sessions, ex.id);
  if (!h.length) return { type: 'none', title: 'First time', detail: 'No history yet. Start conservatively and focus on technique — FITTRACK will suggest progressions after this session.' };

  const { s: lastS, se: last } = h[0];
  const lastStr = summarize(last, ex.timed);
  const done = last.sets.filter((x) => x.completed);
  const weights = done.map((x) => x.weight ?? 0);
  const topW = Math.max(...weights);
  const loaded = topW > 0;

  // Safety first: never progress after pain or poor recovery.
  if (last.pain || lastS.feedback?.pain) {
    return { type: 'pain', title: 'Pain reported — no increase', detail: 'Keep the load the same or lighter, or swap to a pain-free alternative. If pain persists, consult a qualified professional.', suggestedWeight: loaded ? topW : null, last: lastStr };
  }
  if (lastS.feedback && (lastS.feedback.recovery <= 2 || lastS.feedback.difficulty >= 5)) {
    return { type: 'hold', title: 'Hold steady', detail: 'Last session felt very hard or recovery was poor. Repeat the same load and reps before progressing.', suggestedWeight: loaded ? topW : null, last: lastStr };
  }

  const completedAllSets = done.length >= target.sets;
  const hitTop = completedAllSets && done.every((x) => (x.reps ?? 0) >= target.repsMax);
  const inRange = completedAllSets && done.every((x) => (x.reps ?? 0) >= target.repsMin);
  const missedBadly = done.filter((x) => (x.reps ?? 0) < target.repsMin).length >= Math.ceil(done.length / 2);

  // Rest recommendation if reps fall off sharply across sets.
  let rest: string | undefined;
  const r = done.map((x) => x.reps ?? 0);
  if (r.length >= 2 && r[0] > 0 && (r[0] - r[r.length - 1]) / r[0] > 0.3) rest = `Reps dropped from ${r[0]} to ${r[r.length - 1]} across sets — try resting ${target.restSec + 30}s between sets.`;

  if (missedBadly) {
    const prev = h[1];
    const prevMissed = prev && prev.se.sets.filter((x) => x.completed && (x.reps ?? 0) < target.repsMin).length >= Math.ceil(prev.se.sets.filter((x) => x.completed).length / 2);
    if (prevMissed && loaded) {
      const w = round1(topW * 0.9);
      return { type: 'deload', title: `Reduce to ~${w} kg`, detail: 'You were below the target range two sessions running. Drop the load ~10% and rebuild with clean reps.', suggestedWeight: w, rest, last: lastStr };
    }
    return { type: 'hold', title: 'Repeat this load', detail: `Aim to reach at least ${target.repsMin} reps on every set before progressing.`, suggestedWeight: loaded ? topW : null, rest, last: lastStr };
  }

  if (hitTop) {
    if (ex.timed) return { type: 'add_time', title: 'Add 5–10 seconds', detail: 'You hit the full target time on every set. Extend each set slightly.', rest, last: lastStr };
    if (loaded) {
      const w = nextWeight(ex, topW);
      return { type: 'increase_weight', title: `Increase to ${w} kg`, detail: `You completed ${target.sets} × ${target.repsMax} at ${topW} kg. Increase the load and restart at ${target.repsMin} reps. If the next weight isn't available, add 1–2 reps or a slower tempo instead.`, suggestedWeight: w, rest, last: lastStr };
    }
    // Bodyweight: set progression first for non-beginners, then harder variation.
    const prevTop = h[1] && h[1].se.sets.filter((x) => x.completed).length >= target.sets && h[1].se.sets.filter((x) => x.completed).every((x) => (x.reps ?? 0) >= target.repsMax);
    if (prevTop && target.sets < 4 && experience !== 'beginner') return { type: 'add_set', title: 'Add one set', detail: `You've hit the top of the range two sessions in a row. Add a set (${target.sets + 1} total) or switch to a harder variation.`, rest, last: lastStr };
    return { type: 'harder_variation', title: 'Make it harder', detail: 'You hit the top of the range. Slow the lowering phase to 3–4 seconds, pause at the hardest point, or choose a harder variation.', rest, last: lastStr };
  }

  if (inRange) {
    return { type: 'add_reps', title: 'Add a rep per set', detail: loaded ? `Stay at ${topW} kg and aim for one more rep on each set until you reach ${target.repsMax}.` : `Aim for one more rep per set until you reach ${target.repsMax}.`, suggestedWeight: loaded ? topW : null, rest, last: lastStr };
  }

  return { type: 'hold', title: 'Complete all sets', detail: `Finish all ${target.sets} sets in the ${target.repsMin}–${target.repsMax} range at this load first.`, suggestedWeight: loaded ? topW : null, rest, last: lastStr };
}

/** Last logged weight for pre-filling the tracker. */
export function lastWeight(sessions: WorkoutSession[], exerciseId: string): number | null {
  const h = history(sessions, exerciseId);
  if (!h.length) return null;
  const w = Math.max(...h[0].se.sets.filter((x) => x.completed).map((x) => x.weight ?? 0));
  return w > 0 ? w : null;
}
