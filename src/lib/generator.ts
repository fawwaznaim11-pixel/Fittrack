import { canPerform } from '../data/equipment';
import type {
  DayFocus,
  Exercise,
  Experience,
  Goal,
  Pattern,
  PlanDay,
  PlanExercise,
  Profile,
  SplitId,
  UserEquipment,
  WorkoutPlan,
} from '../types';
import { allExercises, diffRank, generalExercises, isAvoided, PATTERN_FALLBACK } from './exerciseDb';
import { mulberry32, uid } from './utils';

// ───────────────────────── Split metadata ─────────────────────────

export const SPLIT_INFO: Record<SplitId, { name: string; description: string; levels: Experience[] }> = {
  full_body: { name: 'Full Body', description: 'Every session trains the whole body. Great frequency per muscle with manageable volume.', levels: ['beginner', 'intermediate', 'advanced'] },
  upper_lower: { name: 'Upper / Lower', description: 'Alternate upper-body and lower-body days. Each muscle is trained about twice a week.', levels: ['beginner', 'intermediate', 'advanced'] },
  ppl: { name: 'Push / Pull / Legs', description: 'Pushing muscles, pulling muscles and legs on separate days.', levels: ['intermediate', 'advanced'] },
  ppl_ul: { name: 'Upper / Lower + Push / Pull / Legs', description: 'A 5-day hybrid hitting each muscle roughly twice per week.', levels: ['intermediate', 'advanced'] },
  arnold: { name: 'Arnold Split', description: 'Chest & back, shoulders & arms, legs — repeated twice weekly. High volume; for experienced lifters.', levels: ['advanced'] },
  bro: { name: 'Bro Split', description: 'One major muscle group per day. Lower frequency, higher per-session volume.', levels: ['advanced'] },
  custom: { name: 'Custom Split', description: 'Your own edited plan.', levels: ['beginner', 'intermediate', 'advanced'] },
};

export const FOCUS_TITLE: Record<DayFocus, string> = {
  full_a: 'Full Body A',
  full_b: 'Full Body B',
  full_c: 'Full Body C',
  upper: 'Upper Body',
  lower: 'Lower Body',
  push: 'Push Day',
  pull: 'Pull Day',
  legs: 'Leg Day',
  chest_back: 'Chest & Back',
  shoulders_arms: 'Shoulders & Arms',
  chest: 'Chest Day',
  back: 'Back Day',
  shoulders: 'Shoulder Day',
  arms: 'Arm Day',
  conditioning: 'Conditioning & Core',
  custom: 'Custom Workout',
};

/** Ordered slot templates — the generator fills the first N slots based on session length. */
const TEMPLATES: Record<DayFocus, Pattern[]> = {
  full_a: ['squat', 'h_push', 'h_pull', 'hinge', 'v_push', 'core', 'biceps', 'calves'],
  full_b: ['hinge', 'v_pull', 'h_push', 'lunge', 'delt_iso', 'core', 'triceps', 'rear_delt'],
  full_c: ['lunge', 'v_push', 'h_pull', 'squat', 'chest_iso', 'core', 'biceps', 'triceps'],
  upper: ['h_push', 'h_pull', 'v_push', 'v_pull', 'delt_iso', 'biceps', 'triceps', 'rear_delt'],
  lower: ['squat', 'hinge', 'lunge', 'ham_iso', 'calves', 'core', 'glute_iso', 'core'],
  push: ['h_push', 'v_push', 'h_push', 'delt_iso', 'triceps', 'chest_iso', 'triceps', 'delt_iso'],
  pull: ['v_pull', 'h_pull', 'h_pull', 'rear_delt', 'biceps', 'biceps', 'forearms', 'core'],
  legs: ['squat', 'hinge', 'lunge', 'ham_iso', 'glute_iso', 'calves', 'core', 'quad_iso'],
  chest_back: ['h_push', 'h_pull', 'h_push', 'v_pull', 'chest_iso', 'h_pull', 'core', 'rear_delt'],
  shoulders_arms: ['v_push', 'delt_iso', 'biceps', 'triceps', 'rear_delt', 'biceps', 'triceps', 'forearms'],
  chest: ['h_push', 'h_push', 'chest_iso', 'h_push', 'triceps', 'core', 'chest_iso', 'core'],
  back: ['v_pull', 'h_pull', 'hinge', 'h_pull', 'rear_delt', 'biceps', 'v_pull', 'forearms'],
  shoulders: ['v_push', 'delt_iso', 'rear_delt', 'delt_iso', 'v_push', 'core', 'rear_delt', 'core'],
  arms: ['biceps', 'triceps', 'biceps', 'triceps', 'forearms', 'biceps', 'triceps', 'core'],
  conditioning: ['cardio', 'core', 'power', 'cardio', 'core', 'carry', 'core', 'cardio'],
  custom: ['h_push', 'h_pull', 'squat', 'hinge', 'core'],
};

const COMPOUND_PATTERNS = new Set<Pattern>(['h_push', 'v_push', 'h_pull', 'v_pull', 'squat', 'hinge', 'lunge']);

/** Training days → weekdays (0 = Mon). Rest days are spread for recovery. */
const SCHEDULE: Record<number, number[]> = {
  1: [0],
  2: [0, 3],
  3: [0, 2, 4],
  4: [0, 1, 3, 4],
  5: [0, 1, 2, 4, 5],
  6: [0, 1, 2, 3, 4, 5],
};

export function availableSplits(exp: Experience): SplitId[] {
  return (Object.keys(SPLIT_INFO) as SplitId[]).filter((s) => s !== 'custom' && SPLIT_INFO[s].levels.includes(exp));
}

export interface SplitChoice {
  split: SplitId;
  days: DayFocus[];
  rationale: string[];
}

export function chooseSplit(p: Profile): SplitChoice {
  const n = Math.max(1, Math.min(6, p.daysPerWeek));
  const why: string[] = [];
  const allowed = availableSplits(p.experience);

  let split: SplitId;
  if (p.splitPreference !== 'auto' && p.splitPreference !== 'custom' && allowed.includes(p.splitPreference)) {
    split = p.splitPreference;
    why.push(`Using your preferred ${SPLIT_INFO[split].name} split.`);
  } else {
    if (p.splitPreference !== 'auto' && p.splitPreference !== 'custom') {
      why.push(`${SPLIT_INFO[p.splitPreference].name} isn't recommended at the ${p.experience} level, so a more suitable split was chosen.`);
    }
    if (p.experience === 'beginner') split = n <= 3 ? 'full_body' : 'upper_lower';
    else if (p.experience === 'intermediate') split = n <= 3 ? 'full_body' : n === 4 ? 'upper_lower' : n === 5 ? 'ppl_ul' : 'ppl';
    else {
      if (n <= 2) split = 'full_body';
      else if (n === 3) split = p.goal === 'build_muscle' || p.goal === 'lean_muscle' ? 'ppl' : 'full_body';
      else if (n === 4) split = 'upper_lower';
      else if (n === 5) split = 'ppl_ul';
      else split = p.goal === 'build_muscle' ? 'arnold' : 'ppl';
    }
    why.push(`${SPLIT_INFO[split].name} matches ${n} training day${n > 1 ? 's' : ''} per week at the ${p.experience} level.`);
  }

  // Recovery: beginners get at most 4 resistance days; extra days become light conditioning.
  const maxStrength = p.experience === 'beginner' ? 4 : split === 'full_body' ? 4 : 6;
  let strengthDays = Math.min(n, maxStrength);
  if (p.goal === 'endurance' && n >= 3) strengthDays = Math.min(strengthDays, n - 1);
  const extra = n - strengthDays;
  if (extra > 0) {
    why.push(
      p.goal === 'endurance'
        ? `${extra} day${extra > 1 ? 's are' : ' is'} dedicated to conditioning to support your endurance goal.`
        : `To protect recovery, ${extra} of your ${n} days ${extra > 1 ? 'are' : 'is'} light conditioning & core rather than heavy lifting.`,
    );
  }

  let days: DayFocus[] = [];
  const s = strengthDays;
  switch (split) {
    case 'full_body':
      days = (['full_a', 'full_b', 'full_c', 'full_a'] as DayFocus[]).slice(0, s);
      break;
    case 'upper_lower':
      if (s < 2) days = ['full_a'];
      else days = Array.from({ length: s }, (_, i) => (i % 2 === 0 ? 'upper' : 'lower'));
      break;
    case 'ppl':
      if (s < 3) days = (['full_a', 'full_b'] as DayFocus[]).slice(0, s);
      else if (s === 4) days = ['push', 'pull', 'legs', 'upper'];
      else if (s === 5) days = ['push', 'pull', 'legs', 'upper', 'lower'];
      else days = (['push', 'pull', 'legs', 'push', 'pull', 'legs'] as DayFocus[]).slice(0, s);
      break;
    case 'ppl_ul':
      if (s < 5) days = s >= 2 ? Array.from({ length: s }, (_, i) => (i % 2 === 0 ? 'upper' : 'lower')) : ['full_a'];
      else days = (['upper', 'lower', 'push', 'pull', 'legs', 'upper'] as DayFocus[]).slice(0, s);
      break;
    case 'arnold':
      days = (['chest_back', 'shoulders_arms', 'legs', 'chest_back', 'shoulders_arms', 'legs'] as DayFocus[]).slice(0, s);
      if (s < 3) days = (['full_a', 'full_b'] as DayFocus[]).slice(0, s);
      break;
    case 'bro':
      if (s < 5) {
        days = s >= 3 ? (['push', 'pull', 'legs', 'upper'] as DayFocus[]).slice(0, s) : (['full_a', 'full_b'] as DayFocus[]).slice(0, s);
        why.push('A bro split needs 5 days — a push/pull/legs layout fits your schedule better.');
      } else days = (['chest', 'back', 'legs', 'shoulders', 'arms', 'legs'] as DayFocus[]).slice(0, s);
      break;
    default:
      days = ['full_a', 'full_b', 'full_c'].slice(0, s) as DayFocus[];
  }
  for (let i = 0; i < extra; i++) days.push('conditioning');

  // Interleave conditioning days so they don't stack at the end of the week.
  if (extra > 0 && days.length >= 4) {
    const strength = days.filter((d) => d !== 'conditioning');
    const cond = days.filter((d) => d === 'conditioning');
    const merged: DayFocus[] = [];
    const gap = Math.ceil(strength.length / (cond.length + 1));
    strength.forEach((d, i) => {
      merged.push(d);
      if ((i + 1) % gap === 0 && cond.length) merged.push(cond.pop()!);
    });
    days = [...merged, ...cond];
  }

  return { split, days, rationale: why };
}

// ───────────────────────── Prescription ─────────────────────────

interface Scheme {
  compound: [number, number, number]; // repsMin, repsMax, rest
  isolation: [number, number, number];
}

const SCHEMES: Record<Goal, Scheme> = {
  strength: { compound: [4, 6, 150], isolation: [8, 12, 75] },
  build_muscle: { compound: [8, 12, 90], isolation: [10, 15, 60] },
  lean_muscle: { compound: [8, 12, 75], isolation: [12, 15, 60] },
  lose_fat: { compound: [10, 12, 60], isolation: [12, 15, 45] },
  endurance: { compound: [12, 15, 45], isolation: [15, 20, 30] },
  general: { compound: [8, 12, 75], isolation: [10, 15, 60] },
  maintain: { compound: [8, 12, 75], isolation: [10, 15, 60] },
};

const EXERCISES_FOR_DURATION: Record<number, number> = { 20: 3, 30: 4, 45: 5, 60: 6, 90: 8 };

export function prescribe(ex: Exercise, p: Profile): Omit<PlanExercise, 'id' | 'exerciseId' | 'notes'> {
  const isCompound = ex.type === 'compound';
  const scheme = SCHEMES[p.goal][isCompound ? 'compound' : 'isolation'];
  let [repsMin, repsMax, restSec] = scheme;
  const loadable = ex.requires.length > 0 && !ex.requires.every((r) => r === 'pullup' || r === 'dip' || r === 'bench' || r === 'pushupbars');

  if (ex.timed) {
    [repsMin, repsMax] = ex.reps;
    restSec = ex.type === 'cardio' && ex.reps[0] >= 300 ? 60 : Math.min(restSec, 60);
  } else if (!loadable) {
    // Bodyweight: load can't be changed, so use the movement's natural range.
    [repsMin, repsMax] = ex.reps;
    if (p.goal === 'endurance') repsMax = Math.round(repsMax * 1.25);
  } else if (p.goal === 'strength' && isCompound && (ex.unilateral || !COMPOUND_PATTERNS.has(ex.pattern))) {
    // Unilateral / accessory compounds: moderate reps are safer and more practical than 4–6.
    [repsMin, repsMax, restSec] = [6, 10, 90];
  } else if (p.goal === 'strength' && p.experience === 'beginner' && isCompound) {
    [repsMin, repsMax, restSec] = [6, 8, 120];
  }

  let sets: number;
  if (ex.type === 'cardio' && ex.reps[0] >= 300) sets = 1;
  else if (p.experience === 'beginner') sets = isCompound ? 3 : 2;
  else if (p.experience === 'intermediate') sets = isCompound && p.goal === 'strength' ? 4 : 3;
  else sets = isCompound ? 4 : 3;

  return { sets, repsMin, repsMax, restSec };
}

/** Estimated session length in minutes, including a 5-minute warm-up. */
export function estimateMinutes(day: Pick<PlanDay, 'exercises'>, custom: Exercise[] = []): number {
  const all = allExercises(custom);
  let sec = 5 * 60;
  for (const pe of day.exercises) {
    const ex = all.find((e) => e.id === pe.exerciseId);
    const work = ex?.timed ? (pe.repsMin + pe.repsMax) / 2 : ((pe.repsMin + pe.repsMax) / 2) * 3.5 + 10;
    sec += pe.sets * (work + pe.restSec) + 30; // +30s setup per exercise
  }
  return Math.round(sec / 60);
}

export function weightGuidance(ex: Exercise, pe: Pick<PlanExercise, 'repsMax'>, exp: Experience): string {
  if (ex.timed) return ex.type === 'cardio' ? 'Moderate effort — you should be able to speak in short sentences.' : 'Hold with perfect form; stop the set when form breaks.';
  if (ex.requires.length === 0 || ex.requires.every((r) => r === 'pullup' || r === 'dip' || r === 'bench' || r === 'pushupbars'))
    return 'Bodyweight. If the top of the rep range feels easy, slow the lowering phase to 3 seconds or move to a harder variation.';
  if (ex.requires.includes('band')) return 'Choose a band tension that makes the last 2 reps challenging but clean.';
  const base = `Pick a load you could lift for about ${pe.repsMax + 2} reps — end each set with ~2 reps in reserve.`;
  return exp === 'beginner' ? `${base} Start light for the first 2 weeks and master technique.` : base;
}

// ───────────────────────── Warm-up / cool-down ─────────────────────────

const WARMUPS: Record<'upper' | 'lower' | 'full' | 'conditioning', string[]> = {
  upper: ['3–5 min light cardio (brisk walk, bike or jumping jacks)', 'Arm circles & band pull-aparts × 15', 'Cat-cow × 8 and thoracic rotations × 6/side', '1–2 light warm-up sets of your first exercise'],
  lower: ['3–5 min light cardio', 'Leg swings front/side × 10 each', 'Bodyweight squats × 10 and glute bridges × 10', 'Hip openers / world’s greatest stretch × 4/side', '1–2 light warm-up sets of your first exercise'],
  full: ['3–5 min light cardio', 'Arm circles × 10 and leg swings × 10', 'Inchworms × 5 and bodyweight squats × 10', '1–2 light warm-up sets of your first exercise'],
  conditioning: ['3 min easy walking or marching', 'Dynamic stretches: leg swings, arm circles, hip circles', 'Gradually build pace over 2 minutes'],
};
const COOLDOWNS: Record<'upper' | 'lower' | 'full' | 'conditioning', string[]> = {
  upper: ['2–3 min easy walking / breathing', 'Doorway chest stretch 30s/side', 'Lat stretch 30s/side', 'Triceps overhead stretch 30s/side'],
  lower: ['2–3 min easy walking', 'Standing quad stretch 30s/side', 'Hamstring stretch 30s/side', 'Pigeon or figure-4 glute stretch 30s/side', 'Calf stretch against a wall 30s/side'],
  full: ['2–3 min easy walking', 'Child’s pose 45s', 'Hamstring & quad stretch 30s/side', 'Chest doorway stretch 30s/side'],
  conditioning: ['3–5 min gradual slow-down walking', 'Deep breathing 1 min', 'Full-body stretches 30s each'],
};

function region(f: DayFocus): 'upper' | 'lower' | 'full' | 'conditioning' {
  if (['upper', 'push', 'pull', 'chest_back', 'shoulders_arms', 'chest', 'back', 'shoulders', 'arms'].includes(f)) return 'upper';
  if (['lower', 'legs'].includes(f)) return 'lower';
  if (f === 'conditioning') return 'conditioning';
  return 'full';
}

// ───────────────────────── Generation ─────────────────────────

export interface GenContext {
  profile: Profile;
  equipment: UserEquipment[];
  custom: Exercise[];
  seed?: number;
}

function candidatePool(ctx: GenContext): Exercise[] {
  return generalExercises(ctx.custom).filter((e) => canPerform(e.requires, ctx.equipment) && !isAvoided(e, ctx.profile));
}

function pickExercise(
  pattern: Pattern,
  slotIndex: number,
  pool: Exercise[],
  ctx: GenContext,
  usedToday: Set<string>,
  usedWeek: Set<string>,
  rand: () => number,
  focus: DayFocus,
  spinalToday = 0,
): Exercise | null {
  const exp = diffRank(ctx.profile.experience);
  const tryPatterns = [pattern, ...PATTERN_FALLBACK[pattern]];
  for (const pat of tryPatterns) {
    let cands = pool.filter((e) => e.pattern === pat && !usedToday.has(e.id));
    // Conditioning days avoid high-impact moves for beginners; strength days skip long cardio.
    if (focus !== 'conditioning') cands = cands.filter((e) => !(e.type === 'cardio' && e.reps[0] >= 300));
    // Difficulty: never above the user's level; beginners stay on beginner movements when possible.
    const atLevel = cands.filter((e) => diffRank(e.difficulty) <= exp);
    cands = atLevel.length ? atLevel : cands.filter((e) => diffRank(e.difficulty) <= exp + 1);
    if (!cands.length) continue;

    const scored = cands.map((e) => {
      let s = rand() * 1.2;
      if (slotIndex < 2 && e.type === 'compound') s += 0.8;
      if (diffRank(e.difficulty) === exp) s += 0.35;
      if (usedWeek.has(e.id)) s -= 0.9;
      if (e.custom) s += 0.2;
      // Location preferences
      const loaded = e.requires.some((r) => ['bb', 'db', 'db2', 'kb', 'cable', 'latpd', 'legpress', 'smith', 'chestpress'].includes(r));
      if (ctx.profile.location === 'gym' && loaded) s += 0.4;
      if (ctx.profile.location === 'outdoors' && (e.requires.length === 0 || e.requires.includes('band'))) s += 0.5;
      if (ctx.profile.goal === 'strength' && (e.requires.includes('bb') || e.requires.includes('db2'))) s += 0.4;
      if (slotIndex < 2 && e.unilateral && e.type === 'compound') s -= 0.15;
      // Recovery: avoid stacking several heavily spine-loaded lifts in one session.
      if (e.stress.includes('spinal') && spinalToday >= 2) s -= 2;
      else if (e.stress.includes('spinal') && spinalToday >= 1) s -= 0.4;
      return { e, s };
    });
    scored.sort((a, b) => b.s - a.s);
    return scored[0].e;
  }
  return null;
}

export function generateDay(focus: DayFocus, weekday: number, ctx: GenContext, usedWeek: Set<string> = new Set(), seed?: number): PlanDay {
  const rand = mulberry32(seed ?? ctx.seed ?? Date.now());
  const p = ctx.profile;
  const pool = candidatePool(ctx);
  const nTarget = EXERCISES_FOR_DURATION[p.durationMin] ?? Math.max(3, Math.round(p.durationMin / 10));
  const slots = TEMPLATES[focus].slice(0, Math.min(nTarget, TEMPLATES[focus].length));
  const usedToday = new Set<string>();
  const exercises: PlanExercise[] = [];

  let spinal = 0;
  const add = (pat: Pattern, i: number) => {
    const ex = pickExercise(pat, i, pool, ctx, usedToday, usedWeek, rand, focus, spinal);
    if (!ex) return false;
    usedToday.add(ex.id);
    usedWeek.add(ex.id);
    if (ex.stress.includes('spinal')) spinal++;
    exercises.push({ id: uid(), exerciseId: ex.id, ...prescribe(ex, p), notes: '' });
    return true;
  };
  slots.forEach((pat, i) => add(pat, i));
  // If equipment/limitations left empty slots, top up from the rest of the template, then generic fillers.
  const extras: Pattern[] = [...TEMPLATES[focus].slice(slots.length), 'core', 'lunge', 'glute_iso', 'calves', 'core', 'rear_delt', 'cardio'];
  for (const pat of extras) {
    if (exercises.length >= slots.length) break;
    add(pat, exercises.length);
  }

  // Order: compound movements first.
  exercises.sort((a, b) => {
    const ea = pool.find((e) => e.id === a.exerciseId);
    const eb = pool.find((e) => e.id === b.exerciseId);
    const ra = ea ? (COMPOUND_PATTERNS.has(ea.pattern) ? 0 : ea.type === 'cardio' ? 1 : 2) : 2;
    const rb = eb ? (COMPOUND_PATTERNS.has(eb.pattern) ? 0 : eb.type === 'cardio' ? 1 : 2) : 2;
    return focus === 'conditioning' ? 0 : ra - rb;
  });

  const day: PlanDay = {
    id: uid(),
    weekday,
    title: FOCUS_TITLE[focus],
    focus,
    exercises,
    warmup: WARMUPS[region(focus)],
    cooldown: COOLDOWNS[region(focus)],
  };
  fitToDuration(day, p, ctx.custom);
  return day;
}

/** Trim volume so the estimated session fits the user's available time. */
function fitToDuration(day: PlanDay, p: Profile, custom: Exercise[]) {
  const limit = p.durationMin * 1.08;
  let guard = 40;
  while (estimateMinutes(day, custom) > limit && guard-- > 0) {
    // Reduce sets on the last exercise with > 2 sets, else drop the last exercise.
    const reducible = [...day.exercises].reverse().find((e) => e.sets > 2);
    if (reducible) reducible.sets -= 1;
    else if (day.exercises.length > 2) day.exercises.pop();
    else break;
  }
  // Beginners: cap total working sets per session to keep volume manageable.
  if (p.experience === 'beginner') {
    let total = day.exercises.reduce((s, e) => s + e.sets, 0);
    for (let i = day.exercises.length - 1; i >= 0 && total > 16; i--) {
      while (day.exercises[i].sets > 2 && total > 16) {
        day.exercises[i].sets--;
        total--;
      }
    }
  }
}

export function generatePlan(ctx: GenContext): WorkoutPlan {
  const p = ctx.profile;
  const choice = chooseSplit(p);
  const weekdays = SCHEDULE[choice.days.length] ?? SCHEDULE[3];
  const usedWeek = new Set<string>();
  const baseSeed = ctx.seed ?? Math.floor(Math.random() * 1e9);
  const days = choice.days.map((focus, i) => generateDay(focus, weekdays[i], ctx, usedWeek, baseSeed + i * 7919));

  const notes = [...choice.rationale];
  const pool = candidatePool(ctx);
  if (!pool.some((e) => e.pattern === 'h_pull' || e.pattern === 'v_pull'))
    notes.push('Tip: a resistance band or pull-up bar would unlock proper back (pulling) exercises.');
  if (ctx.profile.limitations.length || ctx.profile.avoidText.trim())
    notes.push('Exercises conflicting with the limitations you listed were excluded. This is not medical advice — consult a professional about pain or injuries.');
  notes.push(`Rest days are scheduled between sessions to support recovery.`);

  const now = new Date().toISOString();
  return {
    id: uid(),
    name: `${SPLIT_INFO[choice.split].name} — ${choice.days.length} days/week`,
    split: choice.split,
    rationale: notes.join(' '),
    createdAt: now,
    updatedAt: now,
    days,
  };
}

export function regenerateDay(plan: WorkoutPlan, dayId: string, ctx: GenContext): WorkoutPlan {
  const used = new Set(plan.days.filter((d) => d.id !== dayId).flatMap((d) => d.exercises.map((e) => e.exerciseId)));
  const target = plan.days.find((d) => d.id === dayId);
  if (!target) return plan;
  const focus = target.focus === 'custom' ? 'full_a' : target.focus;
  const fresh = generateDay(focus, target.weekday, ctx, used, Math.floor(Math.random() * 1e9));
  return {
    ...plan,
    updatedAt: new Date().toISOString(),
    days: plan.days.map((d) => (d.id === dayId ? { ...fresh, id: d.id, title: target.title } : d)),
  };
}
