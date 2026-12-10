import { Info } from 'lucide-react';
import type { Profile, WeightEntry } from '../types';
import { BMI_DISCLAIMER, bmi, bmiCategory, maintenanceCalories, proteinTarget, targetProgress } from '../lib/calculations';
import { Badge, ProgressBar } from './ui';
import { round1 } from '../lib/utils';

export default function BodyStats({ profile, weights = [] }: { profile: Profile; weights?: WeightEntry[] }) {
  const tp = targetProgress(profile, weights);
  const b = bmi(profile.heightCm, tp.current);
  const cat = bmiCategory(b);
  const maint = maintenanceCalories({ ...profile, weightKg: tp.current });
  const protein = proteinTarget({ ...profile, weightKg: tp.current });
  const diff = round1(profile.targetWeightKg - tp.current);

  const tiles = [
    { label: 'BMI', value: b ?? '—', extra: <Badge tone={cat.tone === 'lime' ? 'lime' : cat.tone === 'danger' ? 'danger' : cat.tone === 'warn' ? 'warn' : 'info'}>{cat.label}</Badge> },
    { label: 'To target', value: diff === 0 ? 'At target' : `${diff > 0 ? '+' : ''}${diff} kg`, extra: <span className="text-xs text-muted">{diff > 0 ? 'to gain' : diff < 0 ? 'to lose' : '🎯'}</span> },
    { label: 'Maintenance', value: maint ? `${maint.toLocaleString()}` : '—', extra: <span className="text-xs text-muted">kcal/day (est.)</span> },
    { label: 'Protein', value: `${protein} g`, extra: <span className="text-xs text-muted">per day (est.)</span> },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-xl bg-surface2/70 p-3.5">
            <div className="text-xs font-medium uppercase tracking-wider text-muted">{t.label}</div>
            <div className="mt-1 font-display text-xl font-bold">{t.value}</div>
            <div className="mt-1">{t.extra}</div>
          </div>
        ))}
      </div>
      <div>
        <div className="mb-1.5 flex justify-between text-xs text-muted">
          <span>Start {tp.start} kg</span>
          <span className="font-semibold text-fg">{tp.pct}% to target</span>
          <span>Target {profile.targetWeightKg} kg</span>
        </div>
        <ProgressBar value={tp.pct} label="Progress toward target weight" />
      </div>
      <p className="flex gap-2 text-xs text-muted">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>{BMI_DISCLAIMER} Calorie and protein figures are general estimates, not medical advice.</span>
      </p>
    </div>
  );
}
