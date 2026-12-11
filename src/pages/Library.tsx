import { useMemo, useState } from 'react';
import { Heart, Plus, Search, SlidersHorizontal, Trash2 } from 'lucide-react';
import type { Difficulty, Exercise, ExerciseType, MuscleGroup, Req } from '../types';
import { useData } from '../store/data';
import { useToast } from '../store/toast';
import { Badge, Button, EmptyState, PageHeader, Select, useConfirm } from '../components/ui';
import { ExerciseThumb } from '../components/ExerciseDemo';
import { DIFF_TONE, ExerciseDetailModal, FavouriteButton } from '../components/ExerciseViews';
import CustomExerciseForm from '../components/CustomExerciseForm';
import { MUSCLE_LABEL, MUSCLE_ORDER } from '../data/exercises';
import { REQ_LABEL, canPerform } from '../data/equipment';
import { allExercises } from '../lib/exerciseDb';
import { cx, fmtTarget } from '../lib/utils';

type EquipFilter = 'all' | 'available' | 'bodyweight' | Req;

export default function LibraryPage() {
  const { data, custom, update } = useData();
  const toast = useToast();
  const confirm = useConfirm();
  const [q, setQ] = useState('');
  const [muscle, setMuscle] = useState<MuscleGroup | 'all' | 'rugby'>('all');
  const [equip, setEquip] = useState<EquipFilter>('all');
  const [difficulty, setDifficulty] = useState<Difficulty | 'all'>('all');
  const [type, setType] = useState<ExerciseType | 'all'>('all');
  const [favOnly, setFavOnly] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [detail, setDetail] = useState<Exercise | null>(null);
  const [creating, setCreating] = useState(false);

  const all = allExercises(custom);
  const list = useMemo(() => {
    const ql = q.trim().toLowerCase();
    return all.filter((e) => {
      if (ql && !e.name.toLowerCase().includes(ql) && !MUSCLE_LABEL[e.muscle].toLowerCase().includes(ql)) return false;
      if (muscle === 'rugby' ? e.sport !== 'rugby' : muscle !== 'all' && e.muscle !== muscle) return false;
      if (difficulty !== 'all' && e.difficulty !== difficulty) return false;
      if (type !== 'all' && e.type !== type) return false;
      if (favOnly && !data.favourites.includes(e.id)) return false;
      if (equip === 'available' && !canPerform(e.requires, data.equipment)) return false;
      if (equip === 'bodyweight' && e.requires.length > 0) return false;
      if (equip !== 'all' && equip !== 'available' && equip !== 'bodyweight' && !e.requires.includes(equip) && !(equip === 'db' && e.requires.includes('db2'))) return false;
      return true;
    });
  }, [all, q, muscle, difficulty, type, favOnly, equip, data.favourites, data.equipment]);

  const counts = useMemo(() => Object.fromEntries(MUSCLE_ORDER.map((m) => [m, all.filter((e) => e.muscle === m).length])), [all]);
  const activeFilters = [equip !== 'all', difficulty !== 'all', type !== 'all', favOnly].filter(Boolean).length;

  const deleteCustom = async (ex: Exercise) => {
    const used = data.plan?.days.some((d) => d.exercises.some((e) => e.exerciseId === ex.id)) || data.sessions.some((s) => s.exercises.some((e) => e.exerciseId === ex.id));
    if (used) return toast('This exercise is used in your plan or history and cannot be deleted.', 'error');
    if (!(await confirm({ title: `Delete ${ex.name}?`, confirmLabel: 'Delete', danger: true }))) return;
    update((d) => ({ ...d, customExercises: d.customExercises.filter((e) => e.id !== ex.id), favourites: d.favourites.filter((f) => f !== ex.id) }));
    toast('Custom exercise deleted', 'info');
  };

  return (
    <div>
      <PageHeader
        title="Exercise Library"
        subtitle={`${all.length} exercises with instructions, common mistakes and alternatives`}
        action={
          <Button onClick={() => setCreating(true)}>
            <Plus className="h-4 w-4" /> Custom exercise
          </Button>
        }
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search exercises…" className="input h-11 pl-10" aria-label="Search exercises" />
        </div>
        <div className="flex gap-2">
          <Button variant={showFilters || activeFilters ? 'outline' : 'secondary'} className="h-11" onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters}>
            <SlidersHorizontal className="h-4 w-4" /> Filters {activeFilters > 0 && <Badge tone="lime">{activeFilters}</Badge>}
          </Button>
          <Button variant={favOnly ? 'outline' : 'secondary'} className={cx('h-11', favOnly && 'border-danger/50 text-danger')} onClick={() => setFavOnly((v) => !v)} aria-pressed={favOnly}>
            <Heart className={cx('h-4 w-4', favOnly && 'fill-current')} /> Favourites
          </Button>
        </div>
      </div>

      {showFilters && (
        <div className="card mb-4 grid animate-fadeUp gap-3 sm:grid-cols-3">
          <Select label="Equipment" value={equip} onChange={(e) => setEquip(e.target.value as EquipFilter)}>
            <option value="all">Any equipment</option>
            <option value="available">Equipment I own</option>
            <option value="bodyweight">Bodyweight only</option>
            {(Object.keys(REQ_LABEL) as Req[])
              .filter((r) => r !== 'db2')
              .map((r) => (
                <option key={r} value={r}>
                  {REQ_LABEL[r].replace(' (1)', '')}
                </option>
              ))}
          </Select>
          <Select label="Difficulty" value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty | 'all')}>
            <option value="all">All levels</option>
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </Select>
          <Select label="Exercise type" value={type} onChange={(e) => setType(e.target.value as ExerciseType | 'all')}>
            <option value="all">All types</option>
            <option value="compound">Compound</option>
            <option value="isolation">Isolation</option>
            <option value="cardio">Cardio</option>
          </Select>
          {activeFilters > 0 && (
            <button
              className="text-left text-xs text-muted hover:text-fg sm:col-span-3"
              onClick={() => {
                setEquip('all');
                setDifficulty('all');
                setType('all');
                setFavOnly(false);
              }}
            >
              Clear filters
            </button>
          )}
        </div>
      )}

      <div className="scrollbar-thin -mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:px-0">
        {(['all', 'rugby', ...MUSCLE_ORDER] as (MuscleGroup | 'all' | 'rugby')[]).map((m) => (
          <button
            key={m}
            onClick={() => setMuscle(m)}
            aria-pressed={muscle === m}
            className={cx('shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition', muscle === m ? 'border-fg bg-fg text-bg' : 'border-line bg-surface text-muted hover:text-fg')}
          >
            {m === 'all' ? 'All' : m === 'rugby' ? 'Rugby' : MUSCLE_LABEL[m]} <span className="opacity-60">{m === 'all' ? all.length : m === 'rugby' ? all.filter((e) => e.sport === 'rugby').length : counts[m]}</span>
          </button>
        ))}
      </div>

      <p className="mb-3 text-sm text-muted">{list.length} results</p>
      {list.length === 0 ? (
        <EmptyState icon={<Search className="h-5 w-5" />} title="No exercises found" description={favOnly ? 'Tap the heart on any exercise to save it as a favourite.' : 'Try a different search or clear some filters.'} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((e) => {
            const ok = canPerform(e.requires, data.equipment);
            return (
              <div
                key={e.id}
                role="button"
                tabIndex={0}
                onClick={() => setDetail(e)}
                onKeyDown={(ev) => (ev.key === 'Enter' || ev.key === ' ') && (ev.preventDefault(), setDetail(e))}
                className="card group flex cursor-pointer gap-4 p-3 transition hover:border-muted/40"
              >
                <div className="h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-surface2">
                  <ExerciseThumb exercise={e} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-1">
                    <h3 className="font-medium leading-snug">{e.name}</h3>
                    <FavouriteButton id={e.id} className="-mr-1 -mt-1 shrink-0" />
                  </div>
                  <p className="text-xs text-muted">{MUSCLE_LABEL[e.muscle]}</p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    <Badge tone={DIFF_TONE[e.difficulty]} className="capitalize">
                      {e.difficulty}
                    </Badge>
                    <Badge>{e.requires.length ? e.requires.map((r) => REQ_LABEL[r].replace(' (1)', '')).join(' + ') : 'Bodyweight'}</Badge>
                    {e.custom && <Badge tone="info">Custom</Badge>}
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs">
                    <span className="text-muted">3 × {fmtTarget(e.reps[0], e.reps[1], e.timed)}</span>
                    {e.custom ? (
                      <button
                        onClick={(ev) => {
                          ev.stopPropagation();
                          deleteCustom(e);
                        }}
                        className="text-muted hover:text-danger"
                        aria-label={`Delete ${e.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ) : (
                      !ok && <span className="text-muted">Needs equipment</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ExerciseDetailModal exercise={detail} onClose={() => setDetail(null)} />
      <CustomExerciseForm
        open={creating}
        onClose={() => setCreating(false)}
        onSave={(ex) => {
          update((d) => ({ ...d, customExercises: [...d.customExercises, ex] }));
          toast(`${ex.name} added to your library`);
        }}
      />
    </div>
  );
}
