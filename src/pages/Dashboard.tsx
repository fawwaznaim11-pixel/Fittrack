import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Clock, Dumbbell, Play, Trophy } from 'lucide-react';
import { useData } from '../store/data';
import { Badge, Button, Card, CardHeader, EmptyState, ProgressBar } from '../components/ui';
import { BarSeries, TrendChart } from '../components/Charts';
import WeightLogger from '../components/WeightLogger';
import BodyStats from '../components/BodyStats';
import { GOAL_LABEL, currentWeight } from '../lib/calculations';
import { getExercise } from '../lib/exerciseDb';
import { estimateMinutes } from '../lib/generator';
import { todaysDay, upcomingDay } from '../lib/plan';
import { activitySeries, finished, recoveryReminder, sessionTotals, weeklyStreak, workoutsThisWeek } from '../lib/stats';
import { TIPS } from '../data/tips';
import { WEEKDAYS, addDays, cx, fmtDate, fmtNum, fmtTarget, toISODate } from '../lib/utils';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

export default function Dashboard() {
  const { data, custom, active } = useData();
  const navigate = useNavigate();
  const p = data.profile!;
  const plan = data.plan;
  const today = todaysDay(plan);
  const upcoming = upcomingDay(plan);
  const fin = finished(data.sessions);
  const thisWeek = workoutsThisWeek(data.sessions);
  const streak = weeklyStreak(data.sessions);
  const totalVolume = fin.reduce((a, s) => a + sessionTotals(s).volume, 0);
  const planned = plan?.days.length ?? p.daysPerWeek;
  const weight = currentWeight(p, data.weights);
  const doneToday = fin.some((s) => toISODate(new Date(s.startedAt)) === toISODate());
  const reminder = doneToday
    ? { tone: 'lime' as const, title: 'Session complete', body: 'Great work today. Refuel with protein, hydrate and get a good night’s sleep to recover.' }
    : recoveryReminder(data.sessions, p, !!today);
  const tip = TIPS[Math.floor(Date.now() / 86400000) % TIPS.length];

  const weightSeries = useMemo(() => {
    const from = toISODate(addDays(new Date(), -90));
    return data.weights.filter((w) => w.date >= from).map((w) => ({ date: fmtDate(w.date, { day: 'numeric', month: 'short' }), kg: w.weightKg }));
  }, [data.weights]);
  const week = useMemo(() => activitySeries(data.sessions, '1w'), [data.sessions]);
  const recentPRs = data.personalRecords.slice(0, 5);

  const startDay = (dayId?: string) => navigate(dayId ? `/workout?day=${dayId}` : '/workout');

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-muted">{fmtDate(new Date(), { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <h1 className="mt-1 text-2xl font-semibold sm:text-3xl">
            {greeting()}, {p.name}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {GOAL_LABEL[p.goal]} · <span className="capitalize">{p.experience}</span> · {p.daysPerWeek} days a week
          </p>
        </div>
        <p className="text-sm text-muted">
          <span className="text-lg font-semibold tabular-nums text-fg">{weight ?? '—'}</span> kg
          <span className="mx-2 text-muted/50">→</span>
          <span className="text-lg font-semibold tabular-nums text-fg">{p.targetWeightKg}</span> kg target
        </p>
      </section>

      {/* Stats */}
      <section className="card grid grid-cols-3 divide-x divide-line/60 p-0">
        <div className="p-4 sm:p-5">
          <div className="text-xs text-muted">This week</div>
          <div className="mt-1 text-xl font-semibold tabular-nums sm:text-2xl">
            {thisWeek.length}
            <span className="text-sm font-normal text-muted">/{planned}</span>
          </div>
          <ProgressBar value={thisWeek.length} max={planned} className="mt-2 h-1" label="Weekly goal" />
        </div>
        <div className="p-4 sm:p-5">
          <div className="text-xs text-muted">Streak</div>
          <div className="mt-1 text-xl font-semibold tabular-nums sm:text-2xl">
            {streak.current}
            <span className="text-sm font-normal text-muted"> wk</span>
          </div>
          <div className="mt-1 text-xs text-muted">Best {streak.longest}</div>
        </div>
        <div className="p-4 sm:p-5">
          <div className="text-xs text-muted">Volume</div>
          <div className="mt-1 text-xl font-semibold tabular-nums sm:text-2xl">
            {fmtNum(totalVolume >= 10000 ? Math.round(totalVolume / 100) / 10 : totalVolume)}
            <span className="text-sm font-normal text-muted">{totalVolume >= 10000 ? ' t' : ' kg'}</span>
          </div>
          <div className="mt-1 text-xs text-muted">
            {fin.length} workout{fin.length === 1 ? '' : 's'}
          </div>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        {/* Today's workout */}
        <Card className="lg:col-span-2">
          <CardHeader
            title="Today's workout"
            subtitle={WEEKDAYS[(new Date().getDay() + 6) % 7]}
            action={
              <Link to="/plan" className="text-xs text-muted hover:text-fg">
                View plan
              </Link>
            }
          />
          {active ? (
            <div className="flex flex-col items-start gap-3 rounded-xl bg-surface2 p-4">
              <p className="font-semibold">You have a workout in progress: {active.title}</p>
              <Button onClick={() => navigate('/workout')}>
                <Play className="h-4 w-4 fill-current" /> Resume workout
              </Button>
            </div>
          ) : !plan ? (
            <EmptyState icon={<Dumbbell className="h-5 w-5" />} title="No workout plan yet" description="Generate a personalised plan based on your goals and equipment." action={<Button onClick={() => navigate('/plan')}>Create plan</Button>} />
          ) : today ? (
            <div>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-xl font-semibold">{today.title}</h3>
                  <p className="flex items-center gap-1.5 text-sm text-muted">
                    <Clock className="h-3.5 w-3.5" /> ~{estimateMinutes(today, custom)} min · {today.exercises.length} exercises
                    {doneToday && <Badge tone="lime">Completed today</Badge>}
                  </p>
                </div>
                <Button onClick={() => startDay(today.id)}>
                  <Play className="h-4 w-4 fill-current" /> Start Workout
                </Button>
              </div>
              <ol className="divide-y divide-line/60">
                {today.exercises.map((pe, i) => {
                  const ex = getExercise(pe.exerciseId, custom);
                  return (
                    <li key={pe.id} className="flex items-center gap-3 py-2.5">
                      <span className="w-5 shrink-0 text-xs tabular-nums text-muted">{i + 1}</span>
                      <span className="min-w-0 flex-1 truncate text-sm">{ex?.name ?? 'Unknown exercise'}</span>
                      <span className="text-sm tabular-nums text-muted">
                        {pe.sets} × {fmtTarget(pe.repsMin, pe.repsMax, ex?.timed)}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </div>
          ) : (
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-xl font-semibold">Rest day</h3>
                <p className="mt-1 text-sm text-muted">Recovery is where progress happens. Feel like moving anyway?</p>
              </div>
              <div className="flex gap-2">
                {upcoming && (
                  <Button variant="outline" onClick={() => startDay(upcoming.day.id)}>
                    Do {upcoming.day.title} early
                  </Button>
                )}
                <Button variant="secondary" onClick={() => startDay()}>
                  Quick workout
                </Button>
              </div>
            </div>
          )}
        </Card>

        {/* Recovery, upcoming, tip */}
        <Card className="divide-y divide-line/60 py-1">
          <div className="py-4">
            <div className="flex items-center gap-2 text-xs text-muted">
              <span className={cx('h-1.5 w-1.5 rounded-full', reminder.tone === 'warn' ? 'bg-warn' : 'bg-lime')} aria-hidden />
              Recovery
            </div>
            <p className="mt-1.5 text-sm font-medium">{reminder.title}</p>
            <p className="mt-0.5 text-sm text-muted">{reminder.body}</p>
          </div>
          <div className="py-4">
            <div className="text-xs text-muted">Up next</div>
            {upcoming ? (
              <>
                <p className="mt-1.5 text-sm font-medium">{upcoming.day.title}</p>
                <p className="mt-0.5 text-sm text-muted">
                  {upcoming.inDays === 1 ? 'Tomorrow' : WEEKDAYS[upcoming.day.weekday]} · {upcoming.day.exercises.length} exercises · ~{estimateMinutes(upcoming.day, custom)} min
                </p>
              </>
            ) : (
              <p className="mt-1.5 text-sm text-muted">No upcoming sessions scheduled.</p>
            )}
          </div>
          <div className="py-4">
            <div className="text-xs text-muted">Tip</div>
            <p className="mt-1.5 text-sm font-medium">{tip.title}</p>
            <p className="mt-0.5 text-sm text-muted">{tip.body}</p>
          </div>
        </Card>
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Body weight" subtitle="Last 90 days" action={<Link to="/progress" className="text-xs text-muted hover:text-fg">Details</Link>} />
          <TrendChart data={weightSeries} x="date" y="kg" name="Weight" unit="kg" emptyText="Log your weight to see your trend" />
          <div className="mt-4">
            <WeightLogger compact />
          </div>
        </Card>
        <Card>
          <CardHeader title="Recent personal records" />
          {recentPRs.length ? (
            <ul className="divide-y divide-line/60">
              {recentPRs.map((pr) => {
                const ex = getExercise(pr.exerciseId, custom);
                return (
                  <li key={pr.exerciseId} className="flex items-center gap-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm">{ex?.name ?? pr.exerciseId}</div>
                      <div className="text-xs text-muted">{fmtDate(pr.date)}</div>
                    </div>
                    <div className="text-right text-sm font-medium tabular-nums">{pr.weight > 0 ? `${pr.weight} kg × ${pr.reps}` : `${pr.reps} ${ex?.timed ? 's' : 'reps'}`}</div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState icon={<Trophy className="h-5 w-5" />} title="No records yet" description="Complete a workout to start setting PRs." />
          )}
        </Card>
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Weekly activity" subtitle="Training minutes, last 7 days" />
          <BarSeries data={week} x="label" y="minutes" name="Minutes trained" unit="min" highlightLast emptyText="No workouts in the last 7 days" />
        </Card>
        <Card>
          <CardHeader title="Body overview" />
          <div className="[&_.grid]:grid-cols-2 [&_.grid]:lg:grid-cols-2">
            <BodyStats profile={p} weights={data.weights} />
          </div>
        </Card>
      </section>
    </div>
  );

}
