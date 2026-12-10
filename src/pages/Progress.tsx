import { useMemo, useState } from 'react';
import { Activity, ArrowDownRight, ArrowRight, ArrowUpRight, CalendarCheck2, Dumbbell, Flame, History, Medal, Trash2, TrendingUp, Weight } from 'lucide-react';
import { useData } from '../store/data';
import { useToast } from '../store/toast';
import { Badge, Card, CardHeader, EmptyState, PageHeader, Segmented, Select, StatCard } from '../components/ui';
import { BarSeries, TrendChart } from '../components/Charts';
import WeightLogger from '../components/WeightLogger';
import WorkoutHistory from '../components/WorkoutHistory';
import { RANGES, activitySeries, exerciseHistory, finished, loggedExercises, rangeStart, sessionTotals, weeklyStreak, type RangeKey } from '../lib/stats';
import { getExercise } from '../lib/exerciseDb';
import { cx, fmtDate, fmtNum, round1, toISODate } from '../lib/utils';

type Metric = 'workouts' | 'sets' | 'volume' | 'minutes';
const METRIC: Record<Metric, { label: string; unit?: string }> = {
  workouts: { label: 'Workouts' },
  sets: { label: 'Sets' },
  volume: { label: 'Volume', unit: 'kg' },
  minutes: { label: 'Minutes', unit: 'min' },
};

function Trend({ pct }: { pct: number | null }) {
  if (pct == null) return <Badge>New</Badge>;
  if (pct > 1) return (<Badge tone="lime"><ArrowUpRight className="h-3 w-3" /> +{pct}%</Badge>);
  if (pct < -1) return (<Badge tone="warn"><ArrowDownRight className="h-3 w-3" /> {pct}%</Badge>);
  return (<Badge><ArrowRight className="h-3 w-3" /> Steady</Badge>);
}

export default function ProgressPage() {
  const { data, update, custom } = useData();
  const toast = useToast();
  const [range, setRange] = useState<RangeKey>('1m');
  const [metric, setMetric] = useState<Metric>('workouts');
  const logged = useMemo(() => loggedExercises(data.sessions, custom), [data.sessions, custom]);
  const [exId, setExId] = useState<string>('');
  const selected = exId || logged[0]?.id || '';

  const from = rangeStart(range);
  const inRange = finished(data.sessions).filter((s) => toISODate(new Date(s.startedAt)) >= from);
  const totals = inRange.map(sessionTotals);
  const streak = weeklyStreak(data.sessions);
  const series = useMemo(() => activitySeries(data.sessions, range), [data.sessions, range]);

  const weightData = data.weights.filter((w) => w.date >= from).map((w) => ({ date: fmtDate(w.date, { day: 'numeric', month: 'short' }), kg: w.weightKg }));
  const wFirst = data.weights.filter((w) => w.date >= from)[0];
  const wLast = data.weights.at(-1);
  const wChange = wFirst && wLast && weightData.length >= 2 ? round1(wLast.weightKg - wFirst.weightKg) : null;

  const strength = useMemo(() => {
    const h = exerciseHistory(data.sessions, selected).filter((x) => x.date >= from);
    const ex = getExercise(selected, custom);
    const loaded = h.some((x) => x.topWeight > 0);
    return { ex, loaded, points: h.map((x) => ({ date: fmtDate(x.date, { day: 'numeric', month: 'short' }), value: loaded ? x.bestE1rm : x.maxReps })) };
  }, [data.sessions, selected, from, custom]);
  const sFirst = strength.points[0]?.value;
  const sLast = strength.points.at(-1)?.value;
  const sPct = strength.points.length >= 2 && sFirst ? Math.round(((sLast! - sFirst) / sFirst) * 100) : null;

  const prRows = data.personalRecords.map((pr) => {
    const h = exerciseHistory(data.sessions, pr.exerciseId);
    const firstVal = h[0] ? (pr.weight > 0 ? h[0].bestE1rm : h[0].maxReps) : 0;
    const bestVal = pr.weight > 0 ? pr.e1rm : pr.reps;
    return { pr, ex: getExercise(pr.exerciseId, custom), sessions: h.length, pct: h.length >= 2 && firstVal ? Math.round(((bestVal - firstVal) / firstVal) * 100) : null };
  });

  return (
    <div>
      <PageHeader
        title="Progress Tracker"
        subtitle="See how your training and body are changing over time."
        action={<Segmented size="sm" value={range} onChange={setRange} options={RANGES.map((r) => ({ value: r.key, label: r.label }))} />}
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Workouts" value={inRange.length} sub={`${finished(data.sessions).length} all time`} icon={<CalendarCheck2 className="h-4 w-4" />} />
        <StatCard label="Sets completed" value={fmtNum(totals.reduce((a, t) => a + t.sets, 0))} sub={`${fmtNum(totals.reduce((a, t) => a + t.reps, 0))} reps`} icon={<Dumbbell className="h-4 w-4" />} />
        <StatCard label="Training volume" value={`${fmtNum(totals.reduce((a, t) => a + t.volume, 0))}`} sub="kg lifted (weight × reps)" icon={<TrendingUp className="h-4 w-4" />} />
        <StatCard label="Consistency" value={`${streak.current} wk`} sub={`Current weekly streak · best ${streak.longest}`} icon={<Flame className="h-4 w-4" />} />
      </div>

      <div className="mb-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader
            icon={<Activity className="h-4 w-4" />}
            title={`${METRIC[metric].label} per ${range === '1w' || range === '1m' ? 'day' : range === '1y' ? 'month' : 'week'}`}
            action={<Segmented size="sm" value={metric} onChange={setMetric} options={(Object.keys(METRIC) as Metric[]).map((m) => ({ value: m, label: METRIC[m].label }))} />}
          />
          <BarSeries data={series} x="label" y={metric} name={METRIC[metric].label} unit={METRIC[metric].unit} emptyText="No workouts in this period" />
        </Card>
        <Card>
          <CardHeader icon={<Weight className="h-4 w-4" />} title="Body weight" subtitle={wChange != null ? `${wChange > 0 ? '+' : ''}${wChange} kg in this period` : 'Log regularly to see a trend'} />
          <TrendChart data={weightData} x="date" y="kg" name="Weight" unit="kg" emptyText="No weight entries in this period" />
        </Card>
      </div>

      <div className="mb-6 grid gap-4 lg:grid-cols-[1fr_380px]">
        <Card>
          <CardHeader
            icon={<TrendingUp className="h-4 w-4" />}
            title="Strength progress"
            subtitle={strength.loaded ? 'Best estimated 1-rep max per session (Epley)' : 'Best reps per session'}
            action={sPct != null && <Trend pct={sPct} />}
          />
          {logged.length ? (
            <>
              <Select value={selected} onChange={(e) => setExId(e.target.value)} aria-label="Exercise" className="mb-4 max-w-sm">
                {logged.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
              </Select>
              <TrendChart data={strength.points} x="date" y="value" name={strength.loaded ? 'Est. 1RM' : strength.ex?.timed ? 'Seconds' : 'Reps'} unit={strength.loaded ? 'kg' : undefined} emptyText="No sessions for this exercise in this period" />
            </>
          ) : (
            <EmptyState icon={<TrendingUp className="h-5 w-5" />} title="No strength data yet" description="Complete workouts to chart your strength over time." />
          )}
        </Card>
        <Card>
          <CardHeader icon={<Weight className="h-4 w-4" />} title="Weight log" />
          <WeightLogger />
          <ul className="scrollbar-thin mt-4 max-h-64 space-y-1 overflow-y-auto pr-1">
            {[...data.weights].reverse().map((w, i, arr) => {
              const prev = arr[i + 1];
              const d = prev ? round1(w.weightKg - prev.weightKg) : null;
              return (
                <li key={w.id} className="flex items-center gap-3 rounded-lg px-2 py-1.5 text-sm hover:bg-surface2/60">
                  <span className="flex-1 text-muted">{fmtDate(w.date)}</span>
                  {d != null && d !== 0 && <span className={cx('text-xs', d > 0 ? 'text-info' : 'text-lime')}>{d > 0 ? `+${d}` : d}</span>}
                  <span className="w-16 text-right font-semibold">{w.weightKg} kg</span>
                  <button
                    aria-label={`Delete weight entry ${w.date}`}
                    className="text-muted hover:text-danger"
                    onClick={() => {
                      update((x) => {
                        const weights = x.weights.filter((y) => y.id !== w.id);
                        const latest = weights.at(-1);
                        return { ...x, weights, profile: x.profile && latest ? { ...x.profile, weightKg: latest.weightKg } : x.profile };
                      });
                      toast('Entry removed', 'info');
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              );
            })}
            {!data.weights.length && <li className="py-4 text-center text-sm text-muted">No entries yet</li>}
          </ul>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader icon={<Medal className="h-4 w-4" />} title="Personal records" subtitle="Heaviest set per exercise, and change since your first session" />
          {prRows.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-wider text-muted">
                    <th className="pb-2 font-semibold">Exercise</th>
                    <th className="pb-2 font-semibold">Best</th>
                    <th className="hidden pb-2 font-semibold sm:table-cell">Est. 1RM</th>
                    <th className="pb-2 font-semibold">Trend</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60">
                  {prRows.map(({ pr, ex, pct }) => (
                    <tr key={pr.exerciseId}>
                      <td className="py-2.5 pr-2">
                        <div className="font-medium">{ex?.name ?? pr.exerciseId}</div>
                        <div className="text-xs text-muted">{fmtDate(pr.date)}</div>
                      </td>
                      <td className="py-2.5 pr-2 font-semibold">{pr.weight > 0 ? `${pr.weight} kg × ${pr.reps}` : `${pr.reps}${ex?.timed ? 's' : ' reps'}`}</td>
                      <td className="hidden py-2.5 pr-2 text-muted sm:table-cell">{pr.weight > 0 ? `${pr.e1rm} kg` : '—'}</td>
                      <td className="py-2.5">
                        <Trend pct={pct} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState icon={<Medal className="h-5 w-5" />} title="No personal records yet" description="Your best lifts appear here automatically." />
          )}
        </Card>
        <Card>
          <CardHeader icon={<History className="h-4 w-4" />} title="Workout history" />
          <WorkoutHistory limit={8} />
        </Card>
      </div>
    </div>
  );
}
