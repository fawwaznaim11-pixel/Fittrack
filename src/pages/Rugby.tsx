import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, Info, Play } from 'lucide-react';
import type { Exercise, RugbyPosition } from '../types';
import { useData } from '../store/data';
import { useToast } from '../store/toast';
import { Badge, Button, Card, CardHeader, OptionTile, PageHeader, Segmented, useConfirm } from '../components/ui';
import { ExerciseThumb } from '../components/ExerciseDemo';
import { ExerciseDetailModal } from '../components/ExerciseViews';
import { POSITION_FOCUS, POSITION_LABEL, POSITION_SUB, RUGBY_EXERCISES } from '../data/rugby';
import { getExercise } from '../lib/exerciseDb';
import { estimateMinutes } from '../lib/generator';
import { rugbyPlan, rugbyProgramme } from '../lib/rugby';
import { WEEKDAYS, fmtTarget, uid } from '../lib/utils';

const POSITIONS: RugbyPosition[] = ['forward', 'scrum_half', 'back'];
type BallFilter = 'all' | 'ball' | 'no_ball';

export default function RugbyPage() {
  const { data, update, custom, active } = useData();
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const [detail, setDetail] = useState<Exercise | null>(null);
  const [ballFilter, setBallFilter] = useState<BallFilter>('all');
  const pos = data.settings.rugbyPosition;

  const ctx = useMemo(() => ({ custom, equipment: data.equipment, profile: data.profile }), [custom, data.equipment, data.profile]);
  const sessions = useMemo(() => (pos ? rugbyProgramme(pos, ctx) : []), [pos, ctx]);
  const needsBall = sessions.some((s) => s.needsBall);
  const swapCount = sessions.reduce((n, s) => n + Object.keys(s.swaps).length, 0);

  const drills = useMemo(
    () =>
      RUGBY_EXERCISES.filter((e) => (!pos || e.positions?.includes(pos)) && (ballFilter === 'all' || (ballFilter === 'ball') === e.requires.includes('ball'))),
    [pos, ballFilter],
  );

  const setPosition = (p: RugbyPosition) => update((d) => ({ ...d, settings: { ...d.settings, rugbyPosition: p } }));

  const usePlan = async () => {
    if (!pos) return;
    if (data.plan && !(await confirm({ title: 'Replace your current plan?', message: `Your weekly plan will be replaced with the ${POSITION_LABEL[pos].toLowerCase()} rugby programme. Your workout history is kept.`, confirmLabel: 'Use rugby plan' }))) return;
    update((d) => ({ ...d, plan: rugbyPlan(pos, ctx, uid) }));
    toast('Rugby programme set as your weekly plan', 'success');
    navigate('/plan');
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Rugby" subtitle="Position-specific training, with and without the ball." action={pos ? <Button variant="secondary" onClick={usePlan}>Use as my weekly plan</Button> : undefined} />

      <section>
        <h2 className="mb-3 text-sm font-medium text-muted">Your position</h2>
        <div className="grid gap-2 sm:grid-cols-3">
          {POSITIONS.map((p) => (
            <OptionTile key={p} selected={pos === p} onClick={() => setPosition(p)} title={POSITION_LABEL[p]} description={POSITION_SUB[p]} />
          ))}
        </div>
      </section>

      {!pos ? (
        <Card className="text-sm text-muted">Choose your position to get a weekly programme built for it.</Card>
      ) : (
        <>
          <Card>
            <p className="text-sm">{POSITION_FOCUS[pos].summary}</p>
            <ul className="mt-3 grid gap-1.5 text-sm text-muted sm:grid-cols-2">
              {POSITION_FOCUS[pos].focus.map((f) => (
                <li key={f} className="flex gap-2">
                  <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-muted" />
                  {f}
                </li>
              ))}
            </ul>
          </Card>

          {(needsBall || swapCount > 0) && (
            <div className="space-y-2">
              {needsBall && (
                <p className="flex items-start gap-2 rounded-xl bg-warn/10 px-4 py-3 text-sm text-warn">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    Some drills need a rugby ball. <Link to="/equipment" className="underline">Add one in Equipment</Link> if you have one.
                  </span>
                </p>
              )}
              {swapCount > 0 && (
                <p className="flex items-start gap-2 rounded-xl bg-surface2 px-4 py-3 text-sm text-muted">
                  <Info className="mt-0.5 h-4 w-4 shrink-0" />
                  {swapCount} gym exercise{swapCount === 1 ? ' was' : 's were'} swapped for a version your equipment allows.
                </p>
              )}
            </div>
          )}

          <section>
            <h2 className="mb-3 text-sm font-medium text-muted">Weekly programme · {sessions.length} sessions</h2>
            <div className="grid gap-4 lg:grid-cols-2">
              {sessions.map((s) => (
                <Card key={s.id} className="flex flex-col">
                  <CardHeader
                    title={s.title}
                    subtitle={`${WEEKDAYS[s.weekday]} · ~${estimateMinutes(s, custom)} min · ${s.exercises.length} exercises`}
                  />
                  <p className="-mt-2 mb-3 text-sm text-muted">{s.purpose}</p>
                  <ul className="mb-4 divide-y divide-line/60">
                    {s.exercises.map((pe) => {
                      const ex = getExercise(pe.exerciseId, custom);
                      if (!ex) return null;
                      return (
                        <li key={pe.id}>
                          <button onClick={() => setDetail(ex)} className="flex w-full items-center gap-3 py-2 text-left">
                            <span className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-surface2">
                              <ExerciseThumb exercise={ex} />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm">{ex.name}</span>
                              {pe.notes && <span className="block truncate text-xs text-muted">{pe.notes}</span>}
                            </span>
                            {ex.requires.includes('ball') && <Badge>Ball</Badge>}
                            <span className="shrink-0 text-sm tabular-nums text-muted">
                              {pe.sets} × {fmtTarget(pe.repsMin, pe.repsMax, ex.timed)}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                  <div className="mt-auto">
                    {active ? (
                      <Button variant="secondary" className="w-full" onClick={() => navigate('/workout')}>
                        Workout in progress — resume
                      </Button>
                    ) : (
                      <Button variant="secondary" className="w-full" onClick={() => navigate(`/workout?rugby=${s.id}`)}>
                        <Play className="h-4 w-4 fill-current" /> Start session
                      </Button>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          </section>
        </>
      )}

      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-medium text-muted">
            Rugby drills{pos ? ` for ${POSITION_LABEL[pos].toLowerCase()}` : ''} · {drills.length}
          </h2>
          <Segmented
            size="sm"
            value={ballFilter}
            onChange={setBallFilter}
            options={[
              { value: 'all', label: 'All' },
              { value: 'ball', label: 'With ball' },
              { value: 'no_ball', label: 'No ball' },
            ]}
          />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {drills.map((e) => (
            <button key={e.id} onClick={() => setDetail(e)} className="card overflow-hidden p-0 text-left transition hover:border-muted/40">
              <div className="aspect-[3/2] bg-surface2">
                <ExerciseThumb exercise={e} />
              </div>
              <div className="p-3">
                <div className="text-sm font-medium leading-snug">{e.name}</div>
                <div className="mt-1 text-xs text-muted">{e.requires.includes('ball') ? 'With ball' : 'No ball'}</div>
              </div>
            </button>
          ))}
        </div>
      </section>

      <p className="flex gap-2 text-xs text-muted">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Fit these sessions around team training, and leave the day before a match light. Contact drills here are shadow or partner-controlled; practise live tackling, scrummaging and lifting only with a qualified coach. Stop any drill that causes pain.
      </p>

      <ExerciseDetailModal exercise={detail} onClose={() => setDetail(null)} />
    </div>
  );
}
