import { Activity, Bike, Building2, Flame, HeartPulse, Home, Mountain, Scale, Shield, Sparkles, Trees, Trophy } from 'lucide-react';
import type { Experience, Goal, Location, Profile, StressTag } from '../types';
import { Input, OptionTile, Select, Textarea } from './ui';
import { cx } from '../lib/utils';
import { GOAL_LABEL } from '../lib/calculations';

export const DEFAULT_PROFILE: Profile = {
  name: '',
  age: 25,
  gender: '',
  heightCm: 170,
  weightKg: 70,
  targetWeightKg: 70,
  goal: 'general',
  experience: 'beginner',
  daysPerWeek: 3,
  durationMin: 45,
  location: 'home',
  limitations: [],
  avoidText: '',
  splitPreference: 'auto',
  onboarded: false,
};

export type Errors = Partial<Record<keyof Profile, string>>;

export function validateProfile(p: Profile): Errors {
  const e: Errors = {};
  if (!p.name.trim()) e.name = 'Please enter your name.';
  else if (p.name.length > 40) e.name = 'Keep it under 40 characters.';
  if (!Number.isFinite(p.age) || p.age < 13 || p.age > 100) e.age = 'Age must be between 13 and 100.';
  if (!Number.isFinite(p.heightCm) || p.heightCm < 100 || p.heightCm > 250) e.heightCm = 'Height must be 100–250 cm.';
  if (!Number.isFinite(p.weightKg) || p.weightKg < 30 || p.weightKg > 300) e.weightKg = 'Weight must be 30–300 kg.';
  if (!Number.isFinite(p.targetWeightKg) || p.targetWeightKg < 30 || p.targetWeightKg > 300) e.targetWeightKg = 'Target must be 30–300 kg.';
  return e;
}

const num = (v: string) => (v === '' ? NaN : Number(v));

type Props = { p: Profile; set: (patch: Partial<Profile>) => void; errors?: Errors };

export function PersonalFields({ p, set, errors = {} }: Props) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Input label="Name" value={p.name} onChange={(e) => set({ name: e.target.value })} error={errors.name} placeholder="Your first name" autoComplete="given-name" className="sm:col-span-2" />
      <Input label="Age" type="number" inputMode="numeric" value={Number.isNaN(p.age) ? '' : p.age} onChange={(e) => set({ age: num(e.target.value) })} error={errors.age} suffix="yrs" />
      <Select label="Gender (optional)" value={p.gender} onChange={(e) => set({ gender: e.target.value as Profile['gender'] })}>
        <option value="">Prefer not to say</option>
        <option value="female">Female</option>
        <option value="male">Male</option>
        <option value="other">Other</option>
      </Select>
      <Input label="Height" type="number" inputMode="decimal" value={Number.isNaN(p.heightCm) ? '' : p.heightCm} onChange={(e) => set({ heightCm: num(e.target.value) })} error={errors.heightCm} suffix="cm" />
      <Input label="Current weight" type="number" step="0.1" inputMode="decimal" value={Number.isNaN(p.weightKg) ? '' : p.weightKg} onChange={(e) => set({ weightKg: num(e.target.value) })} error={errors.weightKg} suffix="kg" />
      <Input label="Target weight" type="number" step="0.1" inputMode="decimal" value={Number.isNaN(p.targetWeightKg) ? '' : p.targetWeightKg} onChange={(e) => set({ targetWeightKg: num(e.target.value) })} error={errors.targetWeightKg} suffix="kg" className="sm:col-span-2" />
    </div>
  );
}

const GOAL_ICONS: Record<Goal, JSX.Element> = {
  build_muscle: <Trophy className="h-5 w-5" />,
  lose_fat: <Flame className="h-5 w-5" />,
  lean_muscle: <Sparkles className="h-5 w-5" />,
  strength: <Activity className="h-5 w-5" />,
  endurance: <HeartPulse className="h-5 w-5" />,
  general: <Bike className="h-5 w-5" />,
  maintain: <Scale className="h-5 w-5" />,
};
const GOAL_DESC: Record<Goal, string> = {
  build_muscle: 'Maximise muscle size',
  lose_fat: 'Reduce body fat, keep muscle',
  lean_muscle: 'Add muscle while staying lean',
  strength: 'Lift heavier on key movements',
  endurance: 'Go longer with less fatigue',
  general: 'Feel fitter and healthier',
  maintain: 'Keep your current physique',
};

export function GoalFields({ p, set }: Props) {
  return (
    <div className="space-y-6">
      <div>
        <span className="label">Main fitness goal</span>
        <div className="grid gap-2 sm:grid-cols-2">
          {(Object.keys(GOAL_LABEL) as Goal[]).map((g) => (
            <OptionTile key={g} selected={p.goal === g} onClick={() => set({ goal: g })} title={GOAL_LABEL[g]} description={GOAL_DESC[g]} icon={GOAL_ICONS[g]} />
          ))}
        </div>
      </div>
      <div>
        <span className="label">Training experience</span>
        <div className="grid gap-2 sm:grid-cols-3">
          {(
            [
              ['beginner', 'Beginner', 'Less than ~6 months of consistent training'],
              ['intermediate', 'Intermediate', '6 months – 2 years, comfortable with main lifts'],
              ['advanced', 'Advanced', '2+ years of structured training'],
            ] as [Experience, string, string][]
          ).map(([v, t, d]) => (
            <OptionTile key={v} selected={p.experience === v} onClick={() => set({ experience: v })} title={t} description={d} />
          ))}
        </div>
      </div>
    </div>
  );
}

function Pills<T extends number | string>({ options, value, onChange, fmt }: { options: T[]; value: T; onChange: (v: T) => void; fmt: (v: T) => string }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={String(o)}
          type="button"
          aria-pressed={o === value}
          onClick={() => onChange(o)}
          className={cx('rounded-xl border px-4 py-2 text-sm font-semibold transition', o === value ? 'border-lime bg-lime text-onlime' : 'border-line bg-surface2 text-muted hover:text-fg')}
        >
          {fmt(o)}
        </button>
      ))}
    </div>
  );
}

export function ScheduleFields({ p, set }: Props) {
  return (
    <div className="space-y-6">
      <div>
        <span className="label">Workout days per week</span>
        <Pills options={[2, 3, 4, 5, 6]} value={p.daysPerWeek} onChange={(v) => set({ daysPerWeek: v })} fmt={(v) => `${v} days`} />
      </div>
      <div>
        <span className="label">Average workout duration</span>
        <Pills options={[20, 30, 45, 60, 90]} value={p.durationMin} onChange={(v) => set({ durationMin: v })} fmt={(v) => `${v} min`} />
      </div>
      <div>
        <span className="label">Where do you train?</span>
        <div className="grid gap-2 sm:grid-cols-3">
          {(
            [
              ['home', 'Home', <Home key="h" className="h-5 w-5" />],
              ['gym', 'Gym', <Building2 key="g" className="h-5 w-5" />],
              ['outdoors', 'Outdoors', <Trees key="o" className="h-5 w-5" />],
            ] as [Location, string, JSX.Element][]
          ).map(([v, t, icon]) => (
            <OptionTile key={v} selected={p.location === v} onClick={() => set({ location: v })} title={t} icon={icon} />
          ))}
        </div>
      </div>
    </div>
  );
}

export const LIMITATION_OPTIONS: { tag: StressTag; label: string; description: string }[] = [
  { tag: 'overhead', label: 'Avoid overhead pressing', description: 'Excludes presses and movements with arms overhead' },
  { tag: 'impact', label: 'Avoid jumping / high impact', description: 'Excludes jumps, running intervals, burpees' },
  { tag: 'spinal', label: 'Avoid heavy spinal loading', description: 'Excludes barbell squats, deadlifts, bent-over rows' },
  { tag: 'deep_knee', label: 'Avoid deep knee bending', description: 'Excludes deep squats and split squats' },
  { tag: 'wrist', label: 'Avoid wrist-loaded positions', description: 'Excludes push-ups, planks on hands, front squats' },
  { tag: 'shoulder_ext', label: 'Avoid dips & deep shoulder stretch', description: 'Excludes dips, flyes, pullovers' },
];

export function LimitationFields({ p, set }: Props) {
  const toggle = (t: StressTag) => set({ limitations: p.limitations.includes(t) ? p.limitations.filter((x) => x !== t) : [...p.limitations, t] });
  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3 rounded-xl border border-info/30 bg-info/10 p-3.5 text-sm">
        <Shield className="mt-0.5 h-4 w-4 shrink-0 text-info" />
        <p className="text-fg/90">
          These preferences filter exercises out of your plan. FITTRACK does not diagnose conditions or prescribe rehabilitation — please consult a qualified professional about injuries or pain.
        </p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {LIMITATION_OPTIONS.map((o) => (
          <OptionTile key={o.tag} selected={p.limitations.includes(o.tag)} onClick={() => toggle(o.tag)} title={o.label} description={o.description} icon={<Mountain className="h-4 w-4" />} />
        ))}
      </div>
      <Textarea
        label="Other limitations or exercises to avoid"
        value={p.avoidText}
        onChange={(e) => set({ avoidText: e.target.value })}
        placeholder="e.g. knee discomfort, burpees, lunges — separate with commas"
        maxLength={300}
      />
    </div>
  );
}
