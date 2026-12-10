import { useMemo } from 'react';
import { AlertTriangle, CheckCircle2, Dumbbell, RefreshCw, Wrench } from 'lucide-react';
import type { UserEquipment } from '../types';
import { useData } from '../store/data';
import { useToast } from '../store/toast';
import { Button, Card, PageHeader, StatCard } from '../components/ui';
import { EquipmentPicker } from '../components/EquipmentPicker';
import { canPerform, dumbbellCount } from '../data/equipment';
import { allExercises, alternatives, getExercise, isAvoided } from '../lib/exerciseDb';
import { generatePlan, prescribe } from '../lib/generator';

export default function EquipmentPage() {
  const { data, update, custom } = useData();
  const toast = useToast();
  const p = data.profile!;

  const setEquipment = (eq: UserEquipment[]) => {
    const withNone = eq.some((e) => e.id === 'none') ? eq : [{ id: 'none' as const, quantity: 1, notes: '' }, ...eq];
    update((d) => ({ ...d, equipment: withNone }));
  };

  const available = useMemo(() => allExercises(custom).filter((e) => canPerform(e.requires, data.equipment) && !isAvoided(e, p)), [custom, data.equipment, p]);
  const incompatible = useMemo(
    () =>
      (data.plan?.days ?? []).flatMap((d) =>
        d.exercises
          .filter((pe) => {
            const ex = getExercise(pe.exerciseId, custom);
            return ex && !canPerform(ex.requires, data.equipment);
          })
          .map((pe) => ({ day: d, pe })),
      ),
    [data.plan, data.equipment, custom],
  );

  const autoReplace = () => {
    if (!data.plan) return;
    let replaced = 0;
    let removed = 0;
    const days = data.plan.days.map((day) => {
      const used = new Set(day.exercises.map((e) => e.exerciseId));
      const exercises = day.exercises.flatMap((pe) => {
        const ex = getExercise(pe.exerciseId, custom);
        if (!ex || canPerform(ex.requires, data.equipment)) return [pe];
        const alt = alternatives(ex, { custom, equipment: data.equipment, profile: p, strict: true }).find((a) => !used.has(a.id));
        if (!alt) {
          removed++;
          return [];
        }
        used.add(alt.id);
        replaced++;
        return [{ ...pe, exerciseId: alt.id, ...prescribe(alt, p) }];
      });
      return { ...day, exercises };
    });
    update((d) => (d.plan ? { ...d, plan: { ...d.plan, days, updatedAt: new Date().toISOString() } } : d));
    toast(`Replaced ${replaced} exercise${replaced === 1 ? '' : 's'}${removed ? `, removed ${removed} with no alternative` : ''}`);
  };

  const owned = data.equipment.filter((e) => e.id !== 'none');
  const dbs = dumbbellCount(data.equipment);

  return (
    <div>
      <PageHeader title="Equipment" subtitle="Your plan only uses exercises you can realistically perform with what you own." />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard label="Items owned" value={owned.length} sub={owned.length ? 'plus bodyweight' : 'Bodyweight only'} icon={<Wrench className="h-4 w-4" />} />
        <StatCard label="Exercises unlocked" value={available.length} sub={`of ${allExercises(custom).length} in the library`} icon={<Dumbbell className="h-4 w-4" />} />
        <div className="col-span-2 lg:col-span-1">
          {incompatible.length ? (
            <Card className="h-full border-warn/40">
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warn" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{incompatible.length} plan exercise{incompatible.length > 1 ? 's need' : ' needs'} equipment you don't have</p>
                  <p className="mt-0.5 truncate text-xs text-muted">{incompatible.map((x) => getExercise(x.pe.exerciseId, custom)?.name).join(', ')}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button size="sm" onClick={autoReplace}>
                      Auto-replace
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        update((d) => ({ ...d, plan: generatePlan({ profile: p, equipment: d.equipment, custom }) }));
                        toast('Plan regenerated for your equipment');
                      }}
                    >
                      <RefreshCw className="h-3.5 w-3.5" /> Regenerate plan
                    </Button>
                  </div>
                </div>
              </div>
            </Card>
          ) : (
            <Card className="flex h-full items-center gap-3">
              <CheckCircle2 className="h-5 w-5 text-lime" />
              <p className="text-sm">Your current plan matches your equipment.</p>
            </Card>
          )}
        </div>
      </div>

      {dbs === 1 && (
        <Card className="mb-6 border-info/40">
          <p className="text-sm">
            <b>Single dumbbell detected.</b> <span className="text-muted">Your plan will favour single-arm rows, goblet squats, single-arm presses, curls, overhead extensions and single-leg work — and avoid exercises that need a pair.</span>
          </p>
        </Card>
      )}

      <Card>
        <EquipmentPicker value={data.equipment} onChange={setEquipment} showNotes />
        <p className="mt-6 text-xs text-muted">Changes save automatically. Bodyweight exercises are always available.</p>
      </Card>
    </div>
  );
}
