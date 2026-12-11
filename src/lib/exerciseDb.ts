import { EXERCISES } from '../data/exercises';
import { RUGBY_EXERCISES } from '../data/rugby';
import { canPerform } from '../data/equipment';
import type { Difficulty, Exercise, Pattern, Profile, StressTag, UserEquipment } from '../types';

const LIBRARY = [...EXERCISES, ...RUGBY_EXERCISES];
const BUILTIN = new Map(LIBRARY.map((e) => [e.id, e]));

/** The whole library: general exercises, sport drills and the user's custom exercises. */
export function allExercises(custom: Exercise[]): Exercise[] {
  return custom.length ? [...LIBRARY, ...custom] : LIBRARY;
}

/** General training exercises only (no sport-specific drills) — what the plan generator uses. */
export function generalExercises(custom: Exercise[]): Exercise[] {
  return allExercises(custom).filter((e) => !e.sport);
}

export function getExercise(id: string, custom: Exercise[] = []): Exercise | undefined {
  return BUILTIN.get(id) ?? custom.find((e) => e.id === id);
}

/** Free-text keywords that map onto joint-stress tags. */
const KEYWORD_TAGS: [RegExp, StressTag[]][] = [
  [/knee/, ['deep_knee', 'impact']],
  [/shoulder|rotator/, ['overhead', 'shoulder_ext']],
  [/lower back|back pain|spine|spinal|disc/, ['spinal']],
  [/wrist|hand/, ['wrist']],
  [/jump|impact|ankle|shin/, ['impact']],
  [/overhead/, ['overhead']],
];

export function limitationTags(p: Pick<Profile, 'limitations' | 'avoidText'>): Set<StressTag> {
  const set = new Set<StressTag>(p.limitations);
  const text = p.avoidText.toLowerCase();
  for (const [re, tags] of KEYWORD_TAGS) if (re.test(text)) tags.forEach((t) => set.add(t));
  return set;
}

/** Terms from the avoid text that aren't body-part keywords — matched against exercise names. */
export function avoidTerms(p: Pick<Profile, 'avoidText'>): string[] {
  return p.avoidText
    .toLowerCase()
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 3 && !KEYWORD_TAGS.some(([re]) => re.test(s)));
}

export function isAvoided(ex: Exercise, p: Pick<Profile, 'limitations' | 'avoidText'>): boolean {
  const tags = limitationTags(p);
  if (ex.stress.some((t) => tags.has(t))) return true;
  const name = ex.name.toLowerCase();
  return avoidTerms(p).some((t) => name.includes(t));
}

const DIFF_RANK: Record<Difficulty, number> = { beginner: 0, intermediate: 1, advanced: 2 };
export const diffRank = (d: Difficulty | Profile['experience']) => DIFF_RANK[d];

/** Related patterns used as fallbacks and to find alternatives. */
export const PATTERN_FALLBACK: Record<Pattern, Pattern[]> = {
  h_push: ['v_push', 'chest_iso', 'triceps'],
  v_push: ['h_push', 'delt_iso'],
  h_pull: ['v_pull', 'rear_delt'],
  v_pull: ['h_pull', 'rear_delt'],
  squat: ['lunge', 'quad_iso'],
  lunge: ['squat'],
  hinge: ['glute_iso', 'ham_iso'],
  chest_iso: ['h_push'],
  delt_iso: ['v_push', 'rear_delt'],
  rear_delt: ['h_pull', 'delt_iso'],
  biceps: ['h_pull', 'v_pull', 'forearms'],
  triceps: ['h_push'],
  forearms: ['carry', 'biceps'],
  quad_iso: ['squat', 'lunge'],
  ham_iso: ['hinge', 'glute_iso'],
  glute_iso: ['hinge', 'ham_iso'],
  calves: ['lunge'],
  core: ['carry'],
  carry: ['core', 'forearms'],
  cardio: ['power', 'core'],
  power: ['cardio', 'squat'],
};

export interface AltContext {
  custom: Exercise[];
  equipment: UserEquipment[];
  profile: Profile | null;
  /** When true only equipment-compatible, non-avoided options are returned. */
  strict?: boolean;
}

/** Ranked alternatives for an exercise: same pattern first, then related patterns. */
export function alternatives(ex: Exercise, ctx: AltContext, limit = 6): Exercise[] {
  // Sport drills are only offered as alternatives to other sport drills.
  const pool = allExercises(ctx.custom).filter((e) => e.id !== ex.id && (!e.sport || e.sport === ex.sport));
  const related = new Set(PATTERN_FALLBACK[ex.pattern]);
  const scored = pool
    .map((e) => {
      let s = 0;
      if (e.pattern === ex.pattern) s += 10;
      else if (related.has(e.pattern)) s += 4;
      else return null;
      if (e.muscle === ex.muscle) s += 5;
      s -= Math.abs(diffRank(e.difficulty) - diffRank(ex.difficulty));
      const ok = canPerform(e.requires, ctx.equipment) && !(ctx.profile && isAvoided(e, ctx.profile));
      if (ctx.strict && !ok) return null;
      if (ok) s += 3;
      return { e, s };
    })
    .filter((x): x is { e: Exercise; s: number } => !!x)
    .sort((a, b) => b.s - a.s);
  return scored.slice(0, limit).map((x) => x.e);
}
