import { useState } from 'react';
import { CalendarCheck2, ChevronRight, Clock, Dumbbell, Trash2 } from 'lucide-react';
import type { WorkoutSession } from '../types';
import { useData } from '../store/data';
import { useToast } from '../store/toast';
import { Badge, Button, EmptyState, Modal, useConfirm } from './ui';
import { finished, sessionTotals } from '../lib/stats';
import { getExercise } from '../lib/exerciseDb';
import { fmtDate, fmtDuration, fmtNum } from '../lib/utils';

export function SessionDetail({ session, onClose }: { session: WorkoutSession | null; onClose: () => void }) {
  const { custom, update } = useData();
  const confirm = useConfirm();
  const toast = useToast();
  if (!session) return null;
  const t = sessionTotals(session);
  return (
    <Modal
      open
      onClose={onClose}
      title={session.title}
      footer={
        <Button
          variant="danger"
          onClick={async () => {
            if (await confirm({ title: 'Delete this workout?', message: 'Its sets will be removed from your history and records.', confirmLabel: 'Delete', danger: true })) {
              update((d) => ({ ...d, sessions: d.sessions.filter((s) => s.id !== session.id) }));
              toast('Workout deleted', 'info');
              onClose();
            }
          }}
        >
          <Trash2 className="h-4 w-4" /> Delete workout
        </Button>
      }
    >
      <p className="mb-4 text-sm text-muted">{fmtDate(session.startedAt, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
      <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          ['Duration', fmtDuration(t.durationMs)],
          ['Sets', t.sets],
          ['Reps', t.reps],
          ['Volume', `${fmtNum(t.volume)} kg`],
        ].map(([k, v]) => (
          <div key={k as string} className="rounded-xl bg-surface2/60 p-3">
            <div className="text-[11px] uppercase tracking-wider text-muted">{k}</div>
            <div className="font-display text-lg font-bold">{v}</div>
          </div>
        ))}
      </div>
      <div className="space-y-3">
        {session.exercises.map((e) => {
          const ex = getExercise(e.exerciseId, custom);
          return (
            <div key={e.id} className="rounded-xl border border-line/60 p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="font-semibold">{ex?.name ?? e.exerciseId}</span>
                <span className="flex gap-1">
                  {e.skipped && <Badge>Skipped</Badge>}
                  {e.pain && <Badge tone="warn">Pain reported</Badge>}
                </span>
              </div>
              {!e.skipped && (
                <div className="flex flex-wrap gap-1.5">
                  {e.sets.map((s, i) => (
                    <span key={s.id} className={s.completed ? 'chip text-fg' : 'chip line-through opacity-60'}>
                      {i + 1}: {s.weight ? `${s.weight} kg × ` : ''}
                      {s.reps ?? '—'}
                      {ex?.timed ? 's' : ''}
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
      {session.feedback && (
        <div className="mt-4 rounded-xl bg-surface2/60 p-3 text-sm">
          <p>
            Recovery {session.feedback.recovery}/5 · Difficulty {session.feedback.difficulty}/5 {session.feedback.pain && '· Pain reported'}
          </p>
          {session.feedback.notes && <p className="mt-1 italic text-muted">“{session.feedback.notes}”</p>}
        </div>
      )}
    </Modal>
  );
}

export default function WorkoutHistory({ limit }: { limit?: number }) {
  const { data } = useData();
  const [open, setOpen] = useState<WorkoutSession | null>(null);
  const [showAll, setShowAll] = useState(false);
  const list = finished(data.sessions).reverse();
  const shown = showAll || !limit ? list : list.slice(0, limit);
  if (!list.length) return <EmptyState icon={<CalendarCheck2 className="h-5 w-5" />} title="No workouts logged yet" description="Finished workouts appear here with all your sets and reps." />;
  return (
    <>
      <ul className="space-y-2">
        {shown.map((s) => {
          const t = sessionTotals(s);
          return (
            <li key={s.id}>
              <button onClick={() => setOpen(s)} className="flex w-full items-center gap-3 rounded-xl bg-surface2/50 px-4 py-3 text-left transition hover:bg-surface2">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-lime/10 text-lime">
                  <Dumbbell className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{s.title}</div>
                  <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
                    <span>{fmtDate(s.startedAt, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {fmtDuration(t.durationMs)}
                    </span>
                    <span>{t.sets} sets</span>
                    <span>{fmtNum(t.volume)} kg</span>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-muted" />
              </button>
            </li>
          );
        })}
      </ul>
      {limit && list.length > limit && (
        <Button variant="ghost" size="sm" className="mt-3 w-full" onClick={() => setShowAll((v) => !v)}>
          {showAll ? 'Show less' : `Show all ${list.length} workouts`}
        </Button>
      )}
      <SessionDetail session={open} onClose={() => setOpen(null)} />
    </>
  );
}
