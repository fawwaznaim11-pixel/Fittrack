import type { Goal, NutritionTargets, Profile, WeightEntry } from '../types';
import { round1 } from './utils';

export function bmi(heightCm: number, weightKg: number): number | null {
  if (!heightCm || !weightKg) return null;
  const m = heightCm / 100;
  return round1(weightKg / (m * m));
}

export function bmiCategory(b: number | null): { label: string; tone: 'info' | 'lime' | 'warn' | 'danger' } {
  if (b == null) return { label: '—', tone: 'info' };
  if (b < 18.5) return { label: 'Underweight range', tone: 'info' };
  if (b < 25) return { label: 'Healthy range', tone: 'lime' };
  if (b < 30) return { label: 'Overweight range', tone: 'warn' };
  return { label: 'Obesity range', tone: 'danger' };
}

export const BMI_DISCLAIMER =
  'BMI is a general population screening measure only. It does not distinguish muscle from fat and is not a diagnosis of health. FITTRACK never uses BMI to set your workout difficulty.';

const ACTIVITY_BY_DAYS: Record<number, number> = { 0: 1.2, 1: 1.3, 2: 1.375, 3: 1.45, 4: 1.55, 5: 1.6, 6: 1.725, 7: 1.725 };

/** Mifflin–St Jeor BMR. If gender isn't provided we average the two constants. */
export function bmr(p: Pick<Profile, 'weightKg' | 'heightCm' | 'age' | 'gender'>): number | null {
  if (!p.weightKg || !p.heightCm || !p.age) return null;
  const base = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age;
  const s = p.gender === 'male' ? 5 : p.gender === 'female' ? -161 : -78;
  return Math.round(base + s);
}

export function maintenanceCalories(p: Profile): number | null {
  const b = bmr(p);
  if (b == null) return null;
  return Math.round((b * (ACTIVITY_BY_DAYS[p.daysPerWeek] ?? 1.45)) / 10) * 10;
}

const CAL_ADJ: Record<Goal, number> = {
  build_muscle: 1.1,
  lean_muscle: 1.05,
  lose_fat: 0.85,
  strength: 1.05,
  endurance: 1.0,
  general: 1.0,
  maintain: 1.0,
};

const PROTEIN_G_PER_KG: Record<Goal, number> = {
  build_muscle: 1.8,
  lean_muscle: 1.8,
  lose_fat: 2.0,
  strength: 1.8,
  endurance: 1.5,
  general: 1.4,
  maintain: 1.6,
};

export function proteinTarget(p: Profile): number {
  // Use target weight when losing fat with a large gap, to avoid over-estimating.
  const ref = p.goal === 'lose_fat' && p.targetWeightKg && p.targetWeightKg < p.weightKg ? (p.weightKg + p.targetWeightKg) / 2 : p.weightKg;
  return Math.round(ref * PROTEIN_G_PER_KG[p.goal]);
}

export function suggestedTargets(p: Profile): NutritionTargets {
  const maint = maintenanceCalories(p) ?? 2000;
  const calories = Math.round((maint * CAL_ADJ[p.goal]) / 10) * 10;
  const protein = proteinTarget(p);
  const fat = Math.round((calories * 0.27) / 9);
  const carbs = Math.max(50, Math.round((calories - protein * 4 - fat * 9) / 4));
  const waterMl = Math.round((p.weightKg * 35) / 250) * 250;
  return { custom: false, calories, protein, carbs, fat, waterMl: Math.max(1500, waterMl) };
}

export function currentWeight(profile: Profile | null, weights: WeightEntry[]): number | null {
  if (weights.length) {
    const latest = [...weights].sort((a, b) => a.date.localeCompare(b.date)).at(-1)!;
    return latest.weightKg;
  }
  return profile?.weightKg ?? null;
}

/** Progress from starting weight (earliest log) toward target, 0–100. */
export function targetProgress(profile: Profile, weights: WeightEntry[]): { pct: number; start: number; current: number; remaining: number } {
  const sorted = [...weights].sort((a, b) => a.date.localeCompare(b.date));
  const start = sorted[0]?.weightKg ?? profile.weightKg;
  const current = sorted.at(-1)?.weightKg ?? profile.weightKg;
  const target = profile.targetWeightKg;
  const remaining = round1(target - current);
  const total = target - start;
  if (Math.abs(total) < 0.05) return { pct: Math.abs(remaining) < 0.25 ? 100 : 0, start, current, remaining };
  const pct = Math.max(0, Math.min(100, ((current - start) / total) * 100));
  return { pct: Math.round(pct), start, current, remaining };
}

export const GOAL_LABEL: Record<Goal, string> = {
  build_muscle: 'Build muscle',
  lose_fat: 'Lose fat',
  lean_muscle: 'Build lean muscle',
  strength: 'Improve strength',
  endurance: 'Improve endurance',
  general: 'General fitness',
  maintain: 'Maintain physique',
};

/** Epley estimated one-rep max. */
export function e1rm(weight: number, reps: number): number {
  if (!weight || !reps) return 0;
  if (reps === 1) return weight;
  return round1(weight * (1 + Math.min(reps, 12) / 30));
}

/** Rough MET-based estimate — clearly labelled as an estimate in the UI. */
export function estimateCalories(weightKg: number, minutes: number, met = 5): number {
  return Math.round((met * 3.5 * weightKg * minutes) / 200);
}
