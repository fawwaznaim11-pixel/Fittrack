import type {
  Exercise,
  FoodEntry,
  Measurement,
  PersonalRecord,
  PlanDay,
  ProgressPhoto,
  SessionExercise,
  Settings,
  UserData,
  WeightEntry,
  WorkoutPlan,
  WorkoutSession,
} from '../types';
import { MEASUREMENT_FIELDS } from '../types';
import { idbDelete, idbGet, idbPut } from './idb';
import { supabase } from './supabase';

export const DATA_VERSION = 1;

export const DEFAULT_SETTINGS: Settings = { theme: 'dark', autoStartRest: true, timerSound: true, defaultRestSec: 90 };

export function emptyData(): UserData {
  return {
    version: DATA_VERSION,
    profile: null,
    equipment: [{ id: 'none', quantity: 1, notes: '' }],
    plan: null,
    sessions: [],
    weights: [],
    measurements: [],
    photos: [],
    foods: [],
    water: {},
    nutritionTargets: null,
    personalRecords: [],
    favourites: [],
    customExercises: [],
    settings: DEFAULT_SETTINGS,
  };
}

export interface Repository {
  load(userId: string): Promise<UserData>;
  save(userId: string, prev: UserData, next: UserData): Promise<void>;
  putPhoto(userId: string, id: string, file: Blob): Promise<string>;
  photoUrl(path: string): Promise<string | null>;
  deletePhoto(path: string): Promise<void>;
}

// ───────────────────────── Local (on-device) ─────────────────────────

const key = (userId: string) => `fittrack:data:${userId}`;

export const localRepository: Repository = {
  async load(userId) {
    const raw = localStorage.getItem(key(userId));
    if (!raw) return emptyData();
    try {
      const parsed = JSON.parse(raw) as Partial<UserData>;
      return { ...emptyData(), ...parsed, settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) } };
    } catch {
      throw new Error('Saved data is corrupted and could not be read.');
    }
  },
  async save(userId, _prev, next) {
    try {
      localStorage.setItem(key(userId), JSON.stringify(next));
    } catch (e) {
      throw new Error('Could not save — browser storage may be full.');
    }
  },
  async putPhoto(userId, id, file) {
    const path = `${userId}/${id}`;
    await idbPut(path, file);
    return path;
  },
  async photoUrl(path) {
    const blob = await idbGet(path);
    return blob ? URL.createObjectURL(blob) : null;
  },
  async deletePhoto(path) {
    await idbDelete(path);
  },
};

// ───────────────────────── Supabase (normalized tables) ─────────────────────────

type Row = Record<string, unknown>;

interface TableSpec {
  table: string;
  keyCols: string[];
  rows: (d: UserData, uid: string) => Row[];
}

const exerciseRow = (e: Exercise, uid: string): Row => ({
  id: e.id,
  user_id: uid,
  name: e.name,
  muscle: e.muscle,
  secondary: e.secondary,
  pattern: e.pattern,
  type: e.type,
  difficulty: e.difficulty,
  requires: e.requires,
  stress: e.stress,
  reps_min: e.reps[0],
  reps_max: e.reps[1],
  timed: !!e.timed,
  unilateral: !!e.unilateral,
  instructions: e.instructions,
  mistakes: e.mistakes,
});

/** Upsert order (parents first). Deletes run in reverse order. */
const TABLES: TableSpec[] = [
  {
    table: 'user_profiles',
    keyCols: ['user_id'],
    rows: (d, uid) => [
      {
        user_id: uid,
        name: d.profile?.name ?? '',
        age: d.profile?.age ?? null,
        gender: d.profile?.gender ?? '',
        height_cm: d.profile?.heightCm ?? null,
        weight_kg: d.profile?.weightKg ?? null,
        target_weight_kg: d.profile?.targetWeightKg ?? null,
        goal: d.profile?.goal ?? null,
        experience: d.profile?.experience ?? null,
        days_per_week: d.profile?.daysPerWeek ?? null,
        duration_min: d.profile?.durationMin ?? null,
        location: d.profile?.location ?? null,
        limitations: d.profile?.limitations ?? [],
        avoid_text: d.profile?.avoidText ?? '',
        split_preference: d.profile?.splitPreference ?? 'auto',
        onboarded: d.profile?.onboarded ?? false,
        settings: d.settings,
        nutrition_targets: d.nutritionTargets,
      },
    ],
  },
  { table: 'exercises', keyCols: ['id'], rows: (d, uid) => d.customExercises.map((e) => exerciseRow(e, uid)) },
  { table: 'user_equipment', keyCols: ['equipment_id'], rows: (d, uid) => d.equipment.map((e) => ({ user_id: uid, equipment_id: e.id, quantity: e.quantity, notes: e.notes })) },
  {
    table: 'workout_plans',
    keyCols: ['id'],
    rows: (d, uid) => (d.plan ? [{ id: d.plan.id, user_id: uid, name: d.plan.name, split: d.plan.split, rationale: d.plan.rationale, created_at: d.plan.createdAt, updated_at: d.plan.updatedAt }] : []),
  },
  {
    table: 'workout_days',
    keyCols: ['id'],
    rows: (d, uid) => (d.plan ? d.plan.days.map((day, i) => ({ id: day.id, plan_id: d.plan!.id, user_id: uid, weekday: day.weekday, title: day.title, focus: day.focus, warmup: day.warmup, cooldown: day.cooldown, position: i })) : []),
  },
  {
    table: 'workout_exercises',
    keyCols: ['id'],
    rows: (d, uid) =>
      d.plan
        ? d.plan.days.flatMap((day) => day.exercises.map((pe, i) => ({ id: pe.id, day_id: day.id, user_id: uid, exercise_id: pe.exerciseId, position: i, sets: pe.sets, reps_min: pe.repsMin, reps_max: pe.repsMax, rest_sec: pe.restSec, notes: pe.notes })))
        : [],
  },
  {
    table: 'workout_sessions',
    keyCols: ['id'],
    rows: (d, uid) => d.sessions.map((s) => ({ id: s.id, user_id: uid, plan_day_id: s.planDayId, title: s.title, started_at: s.startedAt, ended_at: s.endedAt, feedback: s.feedback, calories_estimate: s.caloriesEstimate })),
  },
  {
    table: 'session_exercises',
    keyCols: ['id'],
    rows: (d, uid) => d.sessions.flatMap((s) => s.exercises.map((e, i) => ({ id: e.id, session_id: s.id, user_id: uid, exercise_id: e.exerciseId, position: i, reps_min: e.repsMin, reps_max: e.repsMax, rest_sec: e.restSec, skipped: e.skipped, pain: e.pain }))),
  },
  {
    table: 'exercise_sets',
    keyCols: ['id'],
    rows: (d, uid) => d.sessions.flatMap((s) => s.exercises.flatMap((e) => e.sets.map((x, i) => ({ id: x.id, session_exercise_id: e.id, session_id: s.id, user_id: uid, set_number: i + 1, weight: x.weight, reps: x.reps, completed: x.completed })))),
  },
  { table: 'weight_history', keyCols: ['id'], rows: (d, uid) => d.weights.map((w) => ({ id: w.id, user_id: uid, date: w.date, weight_kg: w.weightKg })) },
  {
    table: 'body_measurements',
    keyCols: ['id'],
    rows: (d, uid) => d.measurements.map((m) => ({ id: m.id, user_id: uid, date: m.date, notes: m.notes, ...Object.fromEntries(MEASUREMENT_FIELDS.map((f) => [f, m[f] ?? null])) })),
  },
  { table: 'nutrition_logs', keyCols: ['id'], rows: (d, uid) => d.foods.map((f) => ({ id: f.id, user_id: uid, date: f.date, meal: f.meal, name: f.name, calories: f.calories, protein: f.protein, carbs: f.carbs, fat: f.fat })) },
  { table: 'water_logs', keyCols: ['date'], rows: (d, uid) => Object.entries(d.water).map(([date, ml]) => ({ user_id: uid, date, ml })) },
  {
    table: 'personal_records',
    keyCols: ['exercise_id'],
    rows: (d, uid) => d.personalRecords.map((p) => ({ user_id: uid, exercise_id: p.exerciseId, weight: p.weight, reps: p.reps, e1rm: p.e1rm, date: p.date, session_id: p.sessionId })),
  },
  { table: 'favourite_exercises', keyCols: ['exercise_id'], rows: (d, uid) => d.favourites.map((id) => ({ user_id: uid, exercise_id: id })) },
  { table: 'progress_photos', keyCols: ['id'], rows: (d, uid) => d.photos.map((p) => ({ id: p.id, user_id: uid, date: p.date, note: p.note, storage_path: p.storagePath })) },
];

const keyOf = (r: Row, cols: string[]) => cols.map((c) => String(r[c])).join('|');

function sb() {
  if (!supabase) throw new Error('Supabase is not configured.');
  return supabase;
}

/**
 * Without a usable sign-in, supabase-js falls back to the anonymous key and row-level security
 * returns empty tables, which would look like "no data". Treat that as "can't reach the server yet".
 */
async function requireSession() {
  const { data } = await sb().auth.getSession();
  if (!data.session) throw new Error('Network error: sign-in could not be renewed yet');
}

async function selectAll(table: string, uid: string): Promise<Row[]> {
  const { data, error } = await sb().from(table).select('*').eq('user_id', uid);
  if (error) throw new Error(`${table}: ${error.message}`);
  return (data ?? []) as Row[];
}

const n = (v: unknown): number => (v == null ? 0 : Number(v));
const nOpt = (v: unknown): number | undefined => (v == null ? undefined : Number(v));

export const supabaseRepository: Repository = {
  async load(uid) {
    await requireSession();
    const names = ['user_profiles', 'exercises', 'user_equipment', 'workout_plans', 'workout_days', 'workout_exercises', 'workout_sessions', 'session_exercises', 'exercise_sets', 'weight_history', 'body_measurements', 'nutrition_logs', 'water_logs', 'personal_records', 'favourite_exercises', 'progress_photos'];
    const results = await Promise.all(names.map((t) => selectAll(t, uid)));
    const T = Object.fromEntries(names.map((t, i) => [t, results[i]])) as Record<string, Row[]>;
    const d = emptyData();

    const p = T.user_profiles[0];
    if (p) {
      d.profile = p.goal
        ? {
            name: String(p.name ?? ''),
            age: n(p.age),
            gender: (p.gender as never) ?? '',
            heightCm: n(p.height_cm),
            weightKg: n(p.weight_kg),
            targetWeightKg: n(p.target_weight_kg),
            goal: p.goal as never,
            experience: p.experience as never,
            daysPerWeek: n(p.days_per_week),
            durationMin: n(p.duration_min),
            location: p.location as never,
            limitations: (p.limitations as never) ?? [],
            avoidText: String(p.avoid_text ?? ''),
            splitPreference: (p.split_preference as never) ?? 'auto',
            onboarded: !!p.onboarded,
          }
        : null;
      d.settings = { ...DEFAULT_SETTINGS, ...((p.settings as Settings) ?? {}) };
      d.nutritionTargets = (p.nutrition_targets as UserData['nutritionTargets']) ?? null;
    }

    d.customExercises = T.exercises.map((r) => ({
      id: String(r.id),
      name: String(r.name),
      muscle: r.muscle as never,
      secondary: (r.secondary as never) ?? [],
      pattern: r.pattern as never,
      type: r.type as never,
      difficulty: r.difficulty as never,
      requires: (r.requires as never) ?? [],
      stress: (r.stress as never) ?? [],
      reps: [n(r.reps_min), n(r.reps_max)],
      timed: !!r.timed,
      unilateral: !!r.unilateral,
      instructions: (r.instructions as string[]) ?? [],
      mistakes: (r.mistakes as string[]) ?? [],
      custom: true,
    }));

    if (T.user_equipment.length) d.equipment = T.user_equipment.map((r) => ({ id: r.equipment_id as never, quantity: n(r.quantity), notes: String(r.notes ?? '') }));

    const plan = [...T.workout_plans].sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)))[0];
    if (plan) {
      const days: PlanDay[] = T.workout_days
        .filter((r) => r.plan_id === plan.id)
        .sort((a, b) => n(a.position) - n(b.position))
        .map((r) => ({
          id: String(r.id),
          weekday: n(r.weekday),
          title: String(r.title),
          focus: r.focus as never,
          warmup: (r.warmup as string[]) ?? [],
          cooldown: (r.cooldown as string[]) ?? [],
          exercises: T.workout_exercises
            .filter((x) => x.day_id === r.id)
            .sort((a, b) => n(a.position) - n(b.position))
            .map((x) => ({ id: String(x.id), exerciseId: String(x.exercise_id), sets: n(x.sets), repsMin: n(x.reps_min), repsMax: n(x.reps_max), restSec: n(x.rest_sec), notes: String(x.notes ?? '') })),
        }));
      d.plan = { id: String(plan.id), name: String(plan.name), split: plan.split as never, rationale: String(plan.rationale ?? ''), createdAt: String(plan.created_at), updatedAt: String(plan.updated_at), days } satisfies WorkoutPlan;
    }

    d.sessions = T.workout_sessions
      .map((s): WorkoutSession => ({
        id: String(s.id),
        planDayId: (s.plan_day_id as string) ?? null,
        title: String(s.title),
        startedAt: String(s.started_at),
        endedAt: (s.ended_at as string) ?? null,
        feedback: (s.feedback as WorkoutSession['feedback']) ?? null,
        caloriesEstimate: s.calories_estimate == null ? null : n(s.calories_estimate),
        exercises: T.session_exercises
          .filter((e) => e.session_id === s.id)
          .sort((a, b) => n(a.position) - n(b.position))
          .map((e): SessionExercise => ({
            id: String(e.id),
            exerciseId: String(e.exercise_id),
            repsMin: n(e.reps_min),
            repsMax: n(e.reps_max),
            restSec: n(e.rest_sec),
            skipped: !!e.skipped,
            pain: !!e.pain,
            sets: T.exercise_sets
              .filter((x) => x.session_exercise_id === e.id)
              .sort((a, b) => n(a.set_number) - n(b.set_number))
              .map((x) => ({ id: String(x.id), weight: x.weight == null ? null : n(x.weight), reps: x.reps == null ? null : n(x.reps), completed: !!x.completed })),
          })),
      }))
      .sort((a, b) => a.startedAt.localeCompare(b.startedAt));

    d.weights = T.weight_history.map((r): WeightEntry => ({ id: String(r.id), date: String(r.date), weightKg: n(r.weight_kg) }));
    d.measurements = T.body_measurements.map((r) => {
      const m: Measurement = { id: String(r.id), date: String(r.date), notes: String(r.notes ?? '') };
      for (const f of MEASUREMENT_FIELDS) m[f] = nOpt(r[f]);
      return m;
    });
    d.foods = T.nutrition_logs.map((r): FoodEntry => ({ id: String(r.id), date: String(r.date), meal: r.meal as never, name: String(r.name), calories: n(r.calories), protein: n(r.protein), carbs: n(r.carbs), fat: n(r.fat) }));
    d.water = Object.fromEntries(T.water_logs.map((r) => [String(r.date), n(r.ml)]));
    d.personalRecords = T.personal_records.map((r): PersonalRecord => ({ exerciseId: String(r.exercise_id), weight: n(r.weight), reps: n(r.reps), e1rm: n(r.e1rm), date: String(r.date), sessionId: String(r.session_id ?? '') }));
    d.favourites = T.favourite_exercises.map((r) => String(r.exercise_id));
    d.photos = T.progress_photos.map((r): ProgressPhoto => ({ id: String(r.id), date: String(r.date), note: String(r.note ?? ''), storagePath: String(r.storage_path) }));
    return d;
  },

  async save(uid, prev, next) {
    await requireSession();
    const client = sb();
    const plans = TABLES.map((spec) => {
      const before = new Map(spec.rows(prev, uid).map((r) => [keyOf(r, spec.keyCols), r]));
      const after = new Map(spec.rows(next, uid).map((r) => [keyOf(r, spec.keyCols), r]));
      const upserts = [...after.entries()].filter(([k, r]) => JSON.stringify(before.get(k)) !== JSON.stringify(r)).map(([, r]) => r);
      const deletes = [...before.entries()].filter(([k]) => !after.has(k)).map(([, r]) => r);
      return { spec, upserts, deletes };
    });

    for (const { spec, upserts } of plans) {
      if (!upserts.length) continue;
      const onConflict = spec.keyCols.includes('id') ? 'id' : ['user_id', ...spec.keyCols.filter((c) => c !== 'user_id')].join(',');
      const { error } = await client.from(spec.table).upsert(upserts, { onConflict });
      if (error) throw new Error(`${spec.table}: ${error.message}`);
    }
    for (const { spec, deletes } of [...plans].reverse()) {
      if (!deletes.length) continue;
      if (spec.keyCols.length === 1 && spec.keyCols[0] === 'id') {
        const { error } = await client.from(spec.table).delete().in('id', deletes.map((r) => r.id as string));
        if (error) throw new Error(`${spec.table}: ${error.message}`);
      } else {
        for (const r of deletes) {
          const match: Record<string, unknown> = { user_id: uid };
          spec.keyCols.forEach((c) => (match[c] = r[c]));
          const { error } = await client.from(spec.table).delete().match(match);
          if (error) throw new Error(`${spec.table}: ${error.message}`);
        }
      }
    }
  },

  async putPhoto(uid, id, file) {
    const path = `${uid}/${id}`;
    const { error } = await sb().storage.from('progress-photos').upload(path, file, { upsert: true, contentType: file.type || 'image/jpeg' });
    if (error) throw new Error(error.message);
    return path;
  },
  async photoUrl(path) {
    const { data, error } = await sb().storage.from('progress-photos').createSignedUrl(path, 3600);
    if (error) return null;
    return data.signedUrl;
  },
  async deletePhoto(path) {
    await sb().storage.from('progress-photos').remove([path]);
  },
};
