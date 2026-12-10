import { useMemo, useState, type FormEvent } from 'react';
import { Apple, BookOpen, ChevronLeft, ChevronRight, Droplets, GlassWater, Info, Minus, Plus, Settings2, Trash2, Utensils } from 'lucide-react';
import type { FoodEntry, Goal, Meal, NutritionTargets } from '../types';
import { useData } from '../store/data';
import { useToast } from '../store/toast';
import { Badge, Button, Card, CardHeader, EmptyState, Input, Modal, PageHeader, ProgressBar, Ring, Select } from '../components/ui';
import { BarSeries } from '../components/Charts';
import { GOAL_LABEL, maintenanceCalories, suggestedTargets } from '../lib/calculations';
import { addDays, cx, fmtDate, parseISODate, toISODate, uid } from '../lib/utils';

const MEALS: { id: Meal; label: string }[] = [
  { id: 'breakfast', label: 'Breakfast' },
  { id: 'lunch', label: 'Lunch' },
  { id: 'dinner', label: 'Dinner' },
  { id: 'snack', label: 'Snacks' },
];

const EDU = [
  'Build meals around a protein source, vegetables or fruit, a quality carbohydrate and some healthy fats.',
  'Protein needs for active people are commonly cited around 1.4–2.2 g per kg of body weight per day.',
  'For gradual fat loss, a modest calorie deficit (roughly 10–20%) is generally easier to sustain.',
  'Carbohydrates fuel higher-intensity training; timing them around workouts can help performance.',
  'Whole foods provide fibre, vitamins and minerals that support recovery and overall health.',
];

type FoodForm = { meal: Meal; name: string; calories: string; protein: string; carbs: string; fat: string };
const emptyFood = (meal: Meal = 'breakfast'): FoodForm => ({ meal, name: '', calories: '', protein: '', carbs: '', fat: '' });

export default function NutritionPage() {
  const { data, update } = useData();
  const toast = useToast();
  const p = data.profile!;
  const [date, setDate] = useState(toISODate());
  const [form, setForm] = useState<FoodForm>(emptyFood());
  const [err, setErr] = useState<string | null>(null);
  const [editTargets, setEditTargets] = useState(false);
  const targets = data.nutritionTargets ?? suggestedTargets(p);
  const isToday = date === toISODate();

  const foods = data.foods.filter((f) => f.date === date);
  const sum = foods.reduce((a, f) => ({ calories: a.calories + f.calories, protein: a.protein + f.protein, carbs: a.carbs + f.carbs, fat: a.fat + f.fat }), { calories: 0, protein: 0, carbs: 0, fat: 0 });
  const water = data.water[date] ?? 0;

  const recent = useMemo(() => {
    const seen = new Map<string, FoodEntry>();
    [...data.foods].reverse().forEach((f) => !seen.has(f.name.toLowerCase()) && seen.set(f.name.toLowerCase(), f));
    return [...seen.values()].slice(0, 8);
  }, [data.foods]);

  const week = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const d = toISODate(addDays(new Date(), i - 6));
        return { label: parseISODate(d).toLocaleDateString(undefined, { weekday: 'short' }), calories: data.foods.filter((f) => f.date === d).reduce((a, f) => a + f.calories, 0) };
      }),
    [data.foods],
  );

  const addFood = (e: FormEvent) => {
    e.preventDefault();
    const n = (s: string) => (s === '' ? 0 : Number(s));
    const vals = { calories: n(form.calories), protein: n(form.protein), carbs: n(form.carbs), fat: n(form.fat) };
    if (!form.name.trim()) return setErr('Enter a food name.');
    if (Object.values(vals).some((v) => !Number.isFinite(v) || v < 0 || v > 5000)) return setErr('Nutrition values must be between 0 and 5000.');
    if (form.calories === '') return setErr('Enter calories (use 0 if unknown).');
    setErr(null);
    update((d) => ({ ...d, foods: [...d.foods, { id: uid(), date, meal: form.meal, name: form.name.trim().slice(0, 60), ...vals }] }));
    toast(`${form.name.trim()} logged`);
    setForm(emptyFood(form.meal));
  };

  const setWater = (ml: number) => update((d) => ({ ...d, water: { ...d.water, [date]: Math.max(0, Math.min(10000, ml)) } }));

  const macros = [
    { key: 'protein', label: 'Protein', value: sum.protein, target: targets.protein },
    { key: 'carbs', label: 'Carbohydrates', value: sum.carbs, target: targets.carbs },
    { key: 'fat', label: 'Fat', value: sum.fat, target: targets.fat },
  ];

  return (
    <div>
      <PageHeader
        title="Nutrition"
        subtitle="Simple, flexible tracking. Targets are estimates you can customise."
        action={
          <Button variant="secondary" onClick={() => setEditTargets(true)}>
            <Settings2 className="h-4 w-4" /> Targets
          </Button>
        }
      />

      <div className="mb-5 flex items-center justify-between gap-3 rounded-2xl border border-line/70 bg-surface px-3 py-2">
        <Button variant="ghost" size="icon" aria-label="Previous day" onClick={() => setDate(toISODate(addDays(parseISODate(date), -1)))}>
          <ChevronLeft className="h-5 w-5" />
        </Button>
        <div className="text-center">
          <div className="font-semibold">{isToday ? 'Today' : fmtDate(date, { weekday: 'long' })}</div>
          <div className="text-xs text-muted">{fmtDate(date)}</div>
        </div>
        <Button variant="ghost" size="icon" aria-label="Next day" disabled={isToday} onClick={() => setDate(toISODate(addDays(parseISODate(date), 1)))}>
          <ChevronRight className="h-5 w-5" />
        </Button>
      </div>

      <div className="mb-6 grid gap-4 lg:grid-cols-3">
        <Card className="flex flex-col items-center justify-center gap-4 sm:flex-row lg:flex-col xl:flex-row">
          <Ring value={sum.calories} max={targets.calories} size={140} stroke={12} label="Calories consumed">
            <div>
              <div className="font-display text-2xl font-bold">{Math.round(sum.calories)}</div>
              <div className="text-xs text-muted">of {targets.calories} kcal</div>
            </div>
          </Ring>
          <div className="text-center sm:text-left lg:text-center xl:text-left">
            <div className="text-xs uppercase tracking-wider text-muted">Remaining</div>
            <div className={cx('font-display text-2xl font-bold', sum.calories > targets.calories && 'text-warn')}>{Math.round(targets.calories - sum.calories)} kcal</div>
            <Badge tone={targets.custom ? 'info' : 'lime'}>{targets.custom ? 'Custom target' : `Estimated for: ${GOAL_LABEL[p.goal]}`}</Badge>
          </div>
        </Card>
        <Card>
          <CardHeader icon={<Utensils className="h-4 w-4" />} title="Macronutrients" />
          <div className="space-y-4">
            {macros.map((m) => (
              <div key={m.key}>
                <div className="mb-1.5 flex justify-between text-sm">
                  <span className="font-medium">{m.label}</span>
                  <span className="text-muted">
                    <b className="text-fg">{Math.round(m.value)}</b> / {m.target} g
                  </span>
                </div>
                <ProgressBar value={m.value} max={m.target} tone={m.value > m.target * 1.15 ? 'warn' : 'lime'} label={m.label} />
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <CardHeader icon={<Droplets className="h-4 w-4" />} title="Water" subtitle={`${(water / 1000).toFixed(2)} L of ${(targets.waterMl / 1000).toFixed(1)} L`} />
          <div className="mb-4 flex flex-wrap gap-1.5" aria-hidden="true">
            {Array.from({ length: Math.ceil(targets.waterMl / 250) }, (_, i) => (
              <GlassWater key={i} className={cx('h-6 w-6 transition', i < Math.floor(water / 250) ? 'text-info' : 'text-line')} />
            ))}
          </div>
          <ProgressBar value={water} max={targets.waterMl} tone="info" label="Water intake" />
          <div className="mt-4 flex gap-2">
            <Button variant="secondary" size="sm" onClick={() => setWater(water - 250)} disabled={water <= 0} aria-label="Remove 250 ml">
              <Minus className="h-3.5 w-3.5" />
            </Button>
            <Button size="sm" className="flex-1" onClick={() => setWater(water + 250)}>
              <Plus className="h-3.5 w-3.5" /> 250 ml
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setWater(water + 500)}>
              +500 ml
            </Button>
          </div>
        </Card>
      </div>

      <div className="mb-6 grid gap-4 lg:grid-cols-[400px_1fr]">
        <Card>
          <CardHeader icon={<Plus className="h-4 w-4" />} title="Log food" />
          <form onSubmit={addFood} className="space-y-3" noValidate>
            <div className="grid grid-cols-2 gap-3">
              <Select label="Meal" value={form.meal} onChange={(e) => setForm({ ...form, meal: e.target.value as Meal })}>
                {MEALS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </Select>
              <Input label="Calories" type="number" inputMode="numeric" suffix="kcal" value={form.calories} onChange={(e) => setForm({ ...form, calories: e.target.value })} />
            </div>
            <Input label="Food" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Greek yogurt, 200 g" maxLength={60} />
            <div className="grid grid-cols-3 gap-3">
              <Input label="Protein" type="number" inputMode="decimal" suffix="g" value={form.protein} onChange={(e) => setForm({ ...form, protein: e.target.value })} />
              <Input label="Carbs" type="number" inputMode="decimal" suffix="g" value={form.carbs} onChange={(e) => setForm({ ...form, carbs: e.target.value })} />
              <Input label="Fat" type="number" inputMode="decimal" suffix="g" value={form.fat} onChange={(e) => setForm({ ...form, fat: e.target.value })} />
            </div>
            {err && <p className="text-sm text-danger">{err}</p>}
            <Button type="submit" className="w-full">
              <Plus className="h-4 w-4" /> Add to {MEALS.find((m) => m.id === form.meal)!.label.toLowerCase()}
            </Button>
          </form>
          {recent.length > 0 && (
            <div className="mt-4">
              <div className="label">Quick add recent</div>
              <div className="flex flex-wrap gap-1.5">
                {recent.map((f) => (
                  <button
                    key={f.id}
                    className="chip transition hover:border-lime/50 hover:text-fg"
                    onClick={() => {
                      update((d) => ({ ...d, foods: [...d.foods, { ...f, id: uid(), date, meal: form.meal }] }));
                      toast(`${f.name} added`);
                    }}
                  >
                    <Plus className="h-3 w-3" /> {f.name} · {f.calories}
                  </button>
                ))}
              </div>
            </div>
          )}
        </Card>

        <Card>
          <CardHeader icon={<Apple className="h-4 w-4" />} title="Food diary" subtitle={`${foods.length} item${foods.length === 1 ? '' : 's'}`} />
          {foods.length ? (
            <div className="space-y-4">
              {MEALS.map((m) => {
                const items = foods.filter((f) => f.meal === m.id);
                if (!items.length) return null;
                return (
                  <div key={m.id}>
                    <div className="mb-1.5 flex justify-between text-xs font-semibold uppercase tracking-wider text-muted">
                      <span>{m.label}</span>
                      <span>{items.reduce((a, f) => a + f.calories, 0)} kcal</span>
                    </div>
                    <ul className="divide-y divide-line/60 rounded-xl bg-surface2/40">
                      {items.map((f) => (
                        <li key={f.id} className="flex items-center gap-3 px-3 py-2.5 text-sm">
                          <span className="min-w-0 flex-1 truncate font-medium">{f.name}</span>
                          <span className="hidden text-xs text-muted sm:inline">
                            P {f.protein} · C {f.carbs} · F {f.fat}
                          </span>
                          <span className="w-16 text-right font-semibold">{f.calories}</span>
                          <button aria-label={`Delete ${f.name}`} className="text-muted hover:text-danger" onClick={() => update((d) => ({ ...d, foods: d.foods.filter((x) => x.id !== f.id) }))}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState icon={<Utensils className="h-5 w-5" />} title="Nothing logged" description={isToday ? 'Log your first meal of the day.' : 'No foods were logged on this day.'} />
          )}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader icon={<Apple className="h-4 w-4" />} title="Calories, last 7 days" />
          <BarSeries data={week} x="label" y="calories" name="Calories" unit="kcal" highlightLast emptyText="Log food to see your weekly intake" />
        </Card>
        <Card>
          <CardHeader icon={<BookOpen className="h-4 w-4" />} title="Nutrition basics" />
          <ul className="space-y-2 text-sm text-muted">
            {EDU.map((t) => (
              <li key={t} className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-lime" />
                {t}
              </li>
            ))}
          </ul>
          <p className="mt-4 flex gap-2 rounded-xl bg-surface2/60 p-3 text-xs text-muted">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            General education only — not medical or dietetic advice. Speak to a registered dietitian or doctor for personalised guidance, especially with medical conditions, pregnancy or a history of disordered eating.
          </p>
        </Card>
      </div>

      {editTargets && <TargetsModal open onClose={() => setEditTargets(false)} current={targets} />}
    </div>
  );
}

function TargetsModal({ open, onClose, current }: { open: boolean; onClose: () => void; current: NutritionTargets }) {
  const { data, update } = useData();
  const toast = useToast();
  const p = data.profile!;
  const [goal, setGoal] = useState<Goal>(p.goal);
  const [t, setT] = useState(current);
  const suggestion = suggestedTargets({ ...p, goal });
  const maint = maintenanceCalories(p);

  const save = () => {
    if ([t.calories, t.protein, t.carbs, t.fat, t.waterMl].some((v) => !Number.isFinite(v) || v < 0)) return toast('Targets must be positive numbers', 'error');
    if (t.calories < 1000) toast('That calorie target is very low — consider speaking with a professional.', 'info');
    const custom = JSON.stringify({ ...t, custom: false }) !== JSON.stringify(suggestion);
    update((d) => ({ ...d, nutritionTargets: { ...t, custom }, profile: d.profile ? { ...d.profile, goal } : d.profile }));
    if (goal !== p.goal) toast('Goal updated — regenerate your workout plan to match it.', 'info');
    else toast('Targets saved');
    onClose();
  };

  const field = (k: keyof Omit<NutritionTargets, 'custom'>, label: string, suffix: string) => (
    <Input label={label} type="number" suffix={suffix} value={Number.isFinite(t[k]) ? t[k] : ''} onChange={(e) => setT({ ...t, [k]: e.target.value === '' ? NaN : Number(e.target.value) })} />
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nutrition targets"
      footer={
        <>
          <Button variant="secondary" onClick={() => setT(suggestion)}>
            Use estimate
          </Button>
          <Button onClick={save}>Save targets</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Select
          label="Fitness goal"
          value={goal}
          onChange={(e) => {
            const g = e.target.value as Goal;
            setGoal(g);
            setT(suggestedTargets({ ...p, goal: g }));
          }}
        >
          {(Object.keys(GOAL_LABEL) as Goal[]).map((g) => (
            <option key={g} value={g}>
              {GOAL_LABEL[g]}
            </option>
          ))}
        </Select>
        <div className="rounded-xl bg-surface2/60 p-3 text-xs text-muted">
          Estimated maintenance: <b className="text-fg">{maint ?? '—'} kcal</b> (Mifflin–St Jeor × activity from {p.daysPerWeek} training days). Suggested for {GOAL_LABEL[goal].toLowerCase()}: <b className="text-fg">{suggestion.calories} kcal</b>, {suggestion.protein} g protein. These are estimates — adjust to how your body responds over 2–3 weeks.
        </div>
        <div className="grid grid-cols-2 gap-3">
          {field('calories', 'Calories', 'kcal')}
          {field('protein', 'Protein', 'g')}
          {field('carbs', 'Carbs', 'g')}
          {field('fat', 'Fat', 'g')}
          {field('waterMl', 'Water', 'ml')}
        </div>
      </div>
    </Modal>
  );
}
