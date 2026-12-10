import { useState } from 'react';
import type { Difficulty, Exercise, ExerciseType, MuscleGroup, Pattern, Req } from '../types';
import { Button, Input, Modal, Select, Textarea } from './ui';
import { MUSCLE_LABEL } from '../data/exercises';
import { REQ_LABEL } from '../data/equipment';
import { cx, uid } from '../lib/utils';

const PATTERN_FOR: Record<MuscleGroup, Pattern> = {
  chest: 'h_push',
  back: 'h_pull',
  shoulders: 'v_push',
  biceps: 'biceps',
  triceps: 'triceps',
  forearms: 'forearms',
  quads: 'squat',
  hamstrings: 'hinge',
  glutes: 'glute_iso',
  calves: 'calves',
  abs: 'core',
  cardio: 'cardio',
  full_body: 'power',
};

const REQS = Object.keys(REQ_LABEL) as Req[];

export default function CustomExerciseForm({ open, onClose, onSave }: { open: boolean; onClose: () => void; onSave: (e: Exercise) => void }) {
  const [name, setName] = useState('');
  const [muscle, setMuscle] = useState<MuscleGroup>('chest');
  const [type, setType] = useState<ExerciseType>('compound');
  const [difficulty, setDifficulty] = useState<Difficulty>('beginner');
  const [requires, setRequires] = useState<Req[]>([]);
  const [repsMin, setRepsMin] = useState(8);
  const [repsMax, setRepsMax] = useState(12);
  const [timed, setTimed] = useState(false);
  const [instructions, setInstructions] = useState('');
  const [mistakes, setMistakes] = useState('');
  const [err, setErr] = useState<string | null>(null);

  const reset = () => {
    setName('');
    setRequires([]);
    setInstructions('');
    setMistakes('');
    setErr(null);
  };

  const save = () => {
    if (!name.trim()) return setErr('Give your exercise a name.');
    if (!(repsMin > 0 && repsMax >= repsMin)) return setErr('Rep range is invalid.');
    const ex: Exercise = {
      id: `custom-${uid()}`,
      name: name.trim().slice(0, 60),
      muscle,
      secondary: [],
      pattern: PATTERN_FOR[muscle],
      type: muscle === 'cardio' ? 'cardio' : type,
      difficulty,
      requires: requires.includes('db2') ? requires.filter((r) => r !== 'db') : requires,
      stress: [],
      reps: [repsMin, repsMax],
      timed,
      instructions: instructions.split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 10),
      mistakes: mistakes.split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 10),
      custom: true,
    };
    if (!ex.instructions.length) ex.instructions = ['Perform with controlled technique through a comfortable range of motion.'];
    onSave(ex);
    reset();
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create custom exercise"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save}>Save exercise</Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Name" value={name} onChange={(e) => setName(e.target.value)} className="sm:col-span-2" placeholder="e.g. Landmine Press" maxLength={60} />
        <Select label="Target muscle" value={muscle} onChange={(e) => setMuscle(e.target.value as MuscleGroup)}>
          {Object.entries(MUSCLE_LABEL).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </Select>
        <Select label="Type" value={type} onChange={(e) => setType(e.target.value as ExerciseType)}>
          <option value="compound">Compound</option>
          <option value="isolation">Isolation</option>
          <option value="cardio">Cardio</option>
        </Select>
        <Select label="Difficulty" value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty)}>
          <option value="beginner">Beginner</option>
          <option value="intermediate">Intermediate</option>
          <option value="advanced">Advanced</option>
        </Select>
        <Select label="Measured in" value={timed ? 'time' : 'reps'} onChange={(e) => setTimed(e.target.value === 'time')}>
          <option value="reps">Repetitions</option>
          <option value="time">Seconds</option>
        </Select>
        <Input label={timed ? 'Min seconds' : 'Min reps'} type="number" value={repsMin} onChange={(e) => setRepsMin(+e.target.value)} />
        <Input label={timed ? 'Max seconds' : 'Max reps'} type="number" value={repsMax} onChange={(e) => setRepsMax(+e.target.value)} />
        <div className="sm:col-span-2">
          <span className="label">Equipment required (leave empty for bodyweight)</span>
          <div className="flex flex-wrap gap-1.5">
            {REQS.map((r) => (
              <button
                type="button"
                key={r}
                aria-pressed={requires.includes(r)}
                onClick={() => setRequires((x) => (x.includes(r) ? x.filter((y) => y !== r) : [...x, r]))}
                className={cx('chip transition', requires.includes(r) && 'border-lime bg-lime/15 text-lime')}
              >
                {REQ_LABEL[r]}
              </button>
            ))}
          </div>
        </div>
        <Textarea label="Instructions (one step per line)" value={instructions} onChange={(e) => setInstructions(e.target.value)} className="sm:col-span-2" />
        <Textarea label="Common mistakes (one per line)" value={mistakes} onChange={(e) => setMistakes(e.target.value)} className="sm:col-span-2" />
      </div>
      {err && <p className="mt-3 text-sm text-danger">{err}</p>}
    </Modal>
  );
}
