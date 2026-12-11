// ───────────────────────── Domain types ─────────────────────────

export type Goal =
  | 'build_muscle'
  | 'lose_fat'
  | 'lean_muscle'
  | 'strength'
  | 'endurance'
  | 'general'
  | 'maintain';

export type Experience = 'beginner' | 'intermediate' | 'advanced';
export type Location = 'home' | 'gym' | 'outdoors';
export type Gender = '' | 'male' | 'female' | 'other';
export type Difficulty = 'beginner' | 'intermediate' | 'advanced';

export type MuscleGroup =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'calves'
  | 'abs'
  | 'cardio'
  | 'full_body';

/** Movement pattern — used by the generator to fill slots and find alternatives. */
export type Pattern =
  | 'h_push'
  | 'v_push'
  | 'h_pull'
  | 'v_pull'
  | 'squat'
  | 'hinge'
  | 'lunge'
  | 'chest_iso'
  | 'delt_iso'
  | 'rear_delt'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'quad_iso'
  | 'ham_iso'
  | 'glute_iso'
  | 'calves'
  | 'core'
  | 'carry'
  | 'cardio'
  | 'power';

export type ExerciseType = 'compound' | 'isolation' | 'cardio' | 'mobility';

/** Joint-stress tags used to respect user limitations (not a diagnosis tool). */
export type StressTag = 'overhead' | 'impact' | 'spinal' | 'deep_knee' | 'wrist' | 'shoulder_ext';

export type EquipmentId =
  | 'dumbbells'
  | 'adjustable_dumbbells'
  | 'barbell'
  | 'weight_plates'
  | 'kettlebell'
  | 'none'
  | 'pullup_bar'
  | 'dip_bars'
  | 'pushup_bars'
  | 'resistance_bands'
  | 'cable_machine'
  | 'resistance_tubes'
  | 'bench_press'
  | 'lat_pulldown'
  | 'leg_press'
  | 'smith_machine'
  | 'chest_press_machine'
  | 'treadmill'
  | 'stationary_bike'
  | 'yoga_mat'
  | 'jump_rope'
  | 'gym_bench'
  | 'foam_roller'
  | 'rugby_ball';

/** Abstract requirement tokens; each resolves to one or more concrete equipment ids. */
export type Req =
  | 'db' // any dumbbell
  | 'db2' // a pair of dumbbells
  | 'bb'
  | 'kb'
  | 'bench'
  | 'pullup'
  | 'dip'
  | 'band'
  | 'cable'
  | 'latpd'
  | 'legpress'
  | 'smith'
  | 'chestpress'
  | 'treadmill'
  | 'bike'
  | 'rope'
  | 'plate'
  | 'pushupbars'
  | 'roller'
  | 'ball';

/** Rugby position groups used by the rugby programmes. */
export type RugbyPosition = 'forward' | 'scrum_half' | 'back';

export interface Exercise {
  id: string;
  name: string;
  muscle: MuscleGroup;
  secondary: MuscleGroup[];
  pattern: Pattern;
  type: ExerciseType;
  difficulty: Difficulty;
  /** AND of requirement tokens. Empty = bodyweight. */
  requires: Req[];
  stress: StressTag[];
  /** Suggested reps range [min, max] or seconds for timed holds. */
  reps: [number, number];
  timed?: boolean;
  unilateral?: boolean;
  instructions: string[];
  mistakes: string[];
  custom?: boolean;
  /** Sport-specific drills are kept out of the general plan generator. */
  sport?: 'rugby';
  /** Rugby positions the drill is most useful for. */
  positions?: RugbyPosition[];
}

export interface UserEquipment {
  id: EquipmentId;
  quantity: number;
  notes: string;
}

export type SplitId =
  | 'full_body'
  | 'upper_lower'
  | 'ppl'
  | 'ppl_ul'
  | 'arnold'
  | 'bro'
  | 'custom';

export type DayFocus =
  | 'full_a'
  | 'full_b'
  | 'full_c'
  | 'upper'
  | 'lower'
  | 'push'
  | 'pull'
  | 'legs'
  | 'chest_back'
  | 'shoulders_arms'
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'arms'
  | 'conditioning'
  | 'custom';

export interface Profile {
  name: string;
  age: number;
  gender: Gender;
  heightCm: number;
  weightKg: number;
  targetWeightKg: number;
  goal: Goal;
  experience: Experience;
  daysPerWeek: number;
  durationMin: number;
  location: Location;
  limitations: StressTag[];
  avoidText: string;
  splitPreference: SplitId | 'auto';
  onboarded: boolean;
}

export interface PlanExercise {
  id: string;
  exerciseId: string;
  sets: number;
  repsMin: number;
  repsMax: number;
  restSec: number;
  notes: string;
}

export interface PlanDay {
  id: string;
  weekday: number; // 0 = Monday … 6 = Sunday
  title: string;
  focus: DayFocus;
  exercises: PlanExercise[];
  warmup: string[];
  cooldown: string[];
}

export interface WorkoutPlan {
  id: string;
  name: string;
  split: SplitId;
  rationale: string;
  createdAt: string;
  updatedAt: string;
  days: PlanDay[];
}

export interface SetLog {
  id: string;
  weight: number | null;
  reps: number | null;
  completed: boolean;
}

export interface SessionExercise {
  id: string;
  exerciseId: string;
  repsMin: number;
  repsMax: number;
  restSec: number;
  skipped: boolean;
  pain: boolean;
  sets: SetLog[];
}

export interface SessionFeedback {
  recovery: number; // 1 (poor) – 5 (great)
  difficulty: number; // 1 (easy) – 5 (couldn't finish)
  pain: boolean;
  notes: string;
}

export interface WorkoutSession {
  id: string;
  planDayId: string | null;
  title: string;
  startedAt: string;
  endedAt: string | null;
  exercises: SessionExercise[];
  feedback: SessionFeedback | null;
  caloriesEstimate: number | null;
}

export interface WeightEntry {
  id: string;
  date: string; // YYYY-MM-DD
  weightKg: number;
}

export const MEASUREMENT_FIELDS = [
  'weight',
  'height',
  'chest',
  'waist',
  'shoulders',
  'arms',
  'forearms',
  'thighs',
  'calves',
  'neck',
] as const;
export type MeasurementField = (typeof MEASUREMENT_FIELDS)[number];

export type Measurement = {
  id: string;
  date: string;
  notes: string;
} & Partial<Record<MeasurementField, number>>;

export interface ProgressPhoto {
  id: string;
  date: string;
  note: string;
  storagePath: string; // IndexedDB key (local) or storage object path (Supabase)
}

export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface FoodEntry {
  id: string;
  date: string;
  meal: Meal;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface NutritionTargets {
  custom: boolean;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  waterMl: number;
}

export interface PersonalRecord {
  exerciseId: string;
  weight: number;
  reps: number;
  e1rm: number;
  date: string;
  sessionId: string;
}

export interface Settings {
  theme: 'dark' | 'light';
  autoStartRest: boolean;
  timerSound: boolean;
  defaultRestSec: number;
  rugbyPosition?: RugbyPosition;
}

export interface UserData {
  version: number;
  profile: Profile | null;
  equipment: UserEquipment[];
  plan: WorkoutPlan | null;
  sessions: WorkoutSession[];
  weights: WeightEntry[];
  measurements: Measurement[];
  photos: ProgressPhoto[];
  foods: FoodEntry[];
  water: Record<string, number>;
  nutritionTargets: NutritionTargets | null;
  personalRecords: PersonalRecord[];
  favourites: string[];
  customExercises: Exercise[];
  settings: Settings;
}
