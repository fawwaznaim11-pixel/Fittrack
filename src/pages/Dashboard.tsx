import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BatteryCharging, CalendarDays, Clock, Dumbbell, Flame, Lightbulb, Medal, Play, Target, TrendingUp, Trophy, Weight } from 'lucide-react';
import { useData } from '../store/data';
import { Badge, Button, Card, CardHeader, EmptyState, Ring, StatCard } from '../components/ui';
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
      <section className="relative overflow-hidden rounded-3xl border border-line/70 bg-gradient-to-br from-surface to-surface2 p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-lime/15 blur-3xl" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-sm text-muted">{fmtDate(new Date(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
            <h1 className="mt-1 text-3xl font-bold sm:text-4xl">
              {greeting()}, <span className="text-lime">{p.name}</span>
            </h1>
            <div className="mt-3 flex flex-wrap gap-2">
              <Badge tone="lime">
                <Target className="h-3 w-3" /> {GOAL_LABEL[p.goal]}
              </Badge>
              <Badge className="capitalize">{p.experience}</Badge>
              <Badge>{p.daysPerWeek} days / week</Badge>
            </div>
          </div>
          <div className="flex gap-3">
            <div className="rounded-2xl bg-bg/40 px-5 py-3">
              <div className="text-xs uppercase tracking-wider text-muted">Current</div>
              <div className="font-display text-2xl font-bold">
                {weight ?? '—'} <span className="text-sm font-medium text-muted">kg</span>
              </div>
            </div>
            <div className="rounded-2xl bg-bg/40 px-5 py-3">
              <div className="text-xs uppercase tracking-wider text-muted">Target</div>
              <div className="font-display text-2xl font-bold text-lime">
                {p.targetWeightKg} <span className="text-sm font-medium text-muted">kg</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main cards */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="This week" value={`${thisWeek.length}`} sub={`of ${planned} planned workouts`} icon={<Dumbbell className="h-4 w-4" />} />
        <StatCard label="Streak" value={`${streak.current} wk`} sub={`Longest: ${streak.longest} week${streak.longest === 1 ? '' : 's'}`} icon={<Flame className="h-4 w-4" />} />
        <StatCard label="Total volume" value={`${fmtNum(totalVolume >= 10000 ? Math.round(totalVolume / 100) / 10 : totalVolume)}${totalVolume >= 10000 ? 't' : ' kg'}`} sub={`${fin.length} workout${fin.length === 1 ? '' : 's'} logged`} icon={<TrendingUp className="h-4 w-4" />} />
        <div className="card flex animate-fadeUp flex-col items-start gap-3 sm:flex-row sm:items-center sm:gap-4">
          <Ring value={thisWeek.length} max={planned} size={68} stroke={7} label="Weekly completion">
            <span className="font-display text-base font-bold">{Math.min(100, Math.round((thisWeek.length / Math.max(1, planned)) * 100))}%</span>
          </Ring>
          <div className="min-w-0">
            <div className="text-xs font-medium uppercase tracking-wider text-muted">Weekly goal</div>
            <div className="mt-1 text-sm">{thisWeek.length >= planned ? 'Week complete 🎉' : `${planned - thisWeek.length} to go`}</div>
          </div>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        {/* Today's workout */}
        <Card className="lg:col-span-2">
          <CardHeader
            icon={<CalendarDays className="h-4 w-4" />}
            title="Today's workout"
            subtitle={WEEKDAYS[(new Date().getDay() + 6) % 7]}
            action={
              <Link to="/plan" className="text-xs font-semibold text-muted hover:text-lime">
                View plan
              </Link>
            }
          />
          {active ? (
            <div className="flex flex-col items-start gap-3 rounded-xl bg-lime/10 p-4">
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
                  <h3 className="text-2xl font-bold">{today.title}</h3>
                  <p className="flex items-center gap-1.5 text-sm text-muted">
                    <Clock className="h-3.5 w-3.5" /> ~{estimateMinutes(today, custom)} min · {today.exercises.length} exercises
                    {doneToday && <Badge tone="lime">Completed today</Badge>}
                  </p>
                </div>
                <Button size="lg" onClick={() => startDay(today.id)}>
                  <Play className="h-4 w-4 fill-current" /> Start Workout
                </Button>
              </div>
              <ol className="divide-y divide-line/60">
                {today.exercises.map((pe, i) => {
                  const ex = getExercise(pe.exerciseId, custom);
                  return (
                    <li key={pe.id} className="flex items-center gap-3 py-2.5">
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-surface2 text-xs font-bold text-muted">{i + 1}</span>
                      <span className="min-w-0 flex-1 truncate text-sm font-medium">{ex?.name ?? 'Unknown exercise'}</span>
                      <span className="text-sm text-muted">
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
                <h3 className="text-2xl font-bold">Rest day</h3>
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

        {/* Recovery + upcoming */}
        <div className="flex flex-col gap-4">
          <Card className={cx(reminder.tone === 'warn' && 'border-warn/40')}>
            <CardHeader icon={<BatteryCharging className="h-4 w-4" />} title="Recovery" subtitle={reminder.title} />
            <p className="text-sm text-muted">{reminder.body}</p>
          </Card>
          <Card>
            <CardHeader icon={<ArrowRight className="h-4 w-4" />} title="Upcoming workout" />
            {upcoming ? (
              <div>
                <p className="font-semibold">{upcoming.day.title}</p>
                <p className="text-sm text-muted">
                  {upcoming.inDays === 1 ? 'Tomorrow' : WEEKDAYS[upcoming.day.weekday]} · {upcoming.day.exercises.length} exercises · ~{estimateMinutes(upcoming.day, custom)} min
                </p>
              </div>
            ) : (
              <p className="text-sm text-muted">No upcoming sessions scheduled.</p>
            )}
          </Card>
          <Card>
            <CardHeader icon={<Lightbulb className="h-4 w-4" />} title="Tip of the day" subtitle={tip.title} />
            <p className="text-sm text-muted">{tip.body}</p>
          </Card>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader icon={<Weight className="h-4 w-4" />} title="Body weight" subtitle="Last 90 days" action={<Link to="/progress" className="text-xs font-semibold text-muted hover:text-lime">Details</Link>} />
          <TrendChart data={weightSeries} x="date" y="kg" name="Weight" unit="kg" emptyText="Log your weight to see your trend" />
          <div className="mt-4">
            <WeightLogger compact />
          </div>
        </Card>
        <Card>
          <CardHeader icon={<Trophy className="h-4 w-4" />} title="Recent personal records" />
          {recentPRs.length ? (
            <ul className="space-y-2.5">
              {recentPRs.map((pr) => {
                const ex = getExercise(pr.exerciseId, custom);
                return (
                  <li key={pr.exerciseId} className="flex items-center gap-3 rounded-xl bg-surface2/60 px-3 py-2.5">
                    <Medal className="h-4 w-4 shrink-0 text-lime" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold">{ex?.name ?? pr.exerciseId}</div>
                      <div className="text-xs text-muted">{fmtDate(pr.date)}</div>
                    </div>
                    <div className="text-right text-sm font-bold">{pr.weight > 0 ? `${pr.weight} kg × ${pr.reps}` : `${pr.reps} ${ex?.timed ? 's' : 'reps'}`}</div>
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
          <CardHeader icon={<TrendingUp className="h-4 w-4" />} title="Weekly activity" subtitle="Training minutes, last 7 days" />
          <BarSeries data={week} x="label" y="minutes" name="Minutes trained" unit="min" highlightLast emptyText="No workouts in the last 7 days" />
        </Card>
        <Card>
          <CardHeader icon={<Target className="h-4 w-4" />} title="Body overview" />
          <div className="[&_.grid]:grid-cols-2 [&_.grid]:lg:grid-cols-2">
            <BodyStats profile={p} weights={data.weights} />
          </div>
        </Card>
      </section>
    </div>
  );

}
