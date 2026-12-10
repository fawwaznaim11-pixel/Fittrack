import { useState } from 'react';
import { ArrowLeft, ArrowRight, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { Profile, UserEquipment } from '../types';
import { useData } from '../store/data';
import { useToast } from '../store/toast';
import { Button } from '../components/ui';
import { Logo } from '../components/layout/Layout';
import { DEFAULT_PROFILE, GoalFields, LimitationFields, PersonalFields, ScheduleFields, validateProfile, type Errors } from '../components/ProfileFields';
import { EquipmentPicker } from '../components/EquipmentPicker';
import BodyStats from '../components/BodyStats';
import { generatePlan } from '../lib/generator';
import { suggestedTargets } from '../lib/calculations';
import { toISODate, uid, cx } from '../lib/utils';

const STEPS = [
  { title: 'About you', subtitle: 'Used for body calculations — never to judge or label you.' },
  { title: 'Your goal', subtitle: 'This shapes your rep ranges, rest periods and volume.' },
  { title: 'Your schedule', subtitle: "We'll fit your plan to the time you actually have." },
  { title: 'Your equipment', subtitle: 'Only exercises you can genuinely perform will be recommended.' },
  { title: 'Limitations', subtitle: 'Anything you want to avoid? This step is optional.' },
  { title: 'Your summary', subtitle: 'Review your numbers, then generate your personalised plan.' },
];

export default function Onboarding() {
  const { data, update } = useData();
  const toast = useToast();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [p, setP] = useState<Profile>(data.profile ?? DEFAULT_PROFILE);
  const [eq, setEq] = useState<UserEquipment[]>(data.equipment.length ? data.equipment : [{ id: 'none', quantity: 1, notes: '' }]);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<Profile>) => setP((x) => ({ ...x, ...patch }));

  const next = () => {
    if (step === 0) {
      const e = validateProfile(p);
      setErrors(e);
      if (Object.keys(e).length) return;
    }
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const finish = () => {
    setBusy(true);
    const profile: Profile = { ...p, name: p.name.trim(), onboarded: true };
    const equipment = eq.some((e) => e.id === 'none') ? eq : [{ id: 'none' as const, quantity: 1, notes: '' }, ...eq];
    const plan = generatePlan({ profile, equipment, custom: data.customExercises });
    const today = toISODate();
    update((d) => ({
      ...d,
      profile,
      equipment,
      plan,
      nutritionTargets: d.nutritionTargets?.custom ? d.nutritionTargets : suggestedTargets(profile),
      weights: d.weights.some((w) => w.date === today) ? d.weights : [...d.weights, { id: uid(), date: today, weightKg: profile.weightKg }],
    }));
    toast('Your personalised plan is ready!');
    navigate('/plan');
  };

  return (
    <div className="min-h-screen px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8 flex items-center justify-between">
          <Logo />
          <span className="text-sm text-muted">
            Step {step + 1} of {STEPS.length}
          </span>
        </div>
        <div className="mb-8 flex gap-1.5" aria-hidden="true">
          {STEPS.map((_, i) => (
            <div key={i} className={cx('h-1.5 flex-1 rounded-full transition-all', i <= step ? 'bg-lime' : 'bg-surface2')} />
          ))}
        </div>

        <div key={step} className="card animate-fadeUp p-6 sm:p-8">
          <h1 className="text-2xl font-bold sm:text-3xl">{STEPS[step].title}</h1>
          <p className="mb-6 mt-1 text-sm text-muted">{STEPS[step].subtitle}</p>

          {step === 0 && <PersonalFields p={p} set={set} errors={errors} />}
          {step === 1 && <GoalFields p={p} set={set} />}
          {step === 2 && <ScheduleFields p={p} set={set} />}
          {step === 3 && <EquipmentPicker value={eq} onChange={setEq} />}
          {step === 4 && <LimitationFields p={p} set={set} />}
          {step === 5 && (
            <div className="space-y-6">
              <p className="text-lg">
                Nice to meet you, <span className="font-semibold text-lime">{p.name}</span>. Here's where you're starting from:
              </p>
              <BodyStats profile={p} />
              <div className="grid gap-3 text-sm sm:grid-cols-3">
                <div className="rounded-xl bg-surface2/70 p-3.5">
                  <div className="text-xs uppercase tracking-wider text-muted">Schedule</div>
                  <div className="mt-1 font-semibold">
                    {p.daysPerWeek} days × {p.durationMin} min
                  </div>
                </div>
                <div className="rounded-xl bg-surface2/70 p-3.5">
                  <div className="text-xs uppercase tracking-wider text-muted">Level</div>
                  <div className="mt-1 font-semibold capitalize">{p.experience}</div>
                </div>
                <div className="rounded-xl bg-surface2/70 p-3.5">
                  <div className="text-xs uppercase tracking-wider text-muted">Equipment</div>
                  <div className="mt-1 font-semibold">{eq.filter((e) => e.id !== 'none').length || 'Bodyweight'} {eq.filter((e) => e.id !== 'none').length ? 'items' : 'only'}</div>
                </div>
              </div>
            </div>
          )}

          <div className="mt-8 flex items-center justify-between gap-3">
            <Button variant="ghost" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>
              <ArrowLeft className="h-4 w-4" /> Back
            </Button>
            {step < STEPS.length - 1 ? (
              <Button onClick={next}>
                {step === 4 && !p.limitations.length && !p.avoidText ? 'Skip' : 'Continue'} <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button size="lg" onClick={finish} loading={busy}>
                <Sparkles className="h-4 w-4" /> Generate my plan
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
