import type { Exercise, PlanDay, Profile, RugbyPosition, UserEquipment, WorkoutPlan } from '../types';
import { canPerform } from '../data/equipment';
import { POSITION_LABEL } from '../data/rugby';
import { alternatives, getExercise } from './exerciseDb';

interface Item {
  id: string;
  sets: number;
  reps: [number, number];
  rest: number;
  note?: string;
}

interface SessionTemplate {
  key: string;
  title: string;
  weekday: number;
  purpose: string;
  items: Item[];
}

const I = (id: string, sets: number, reps: [number, number], rest: number, note?: string): Item => ({ id, sets, reps, rest, note });

const WARMUP = [
  '5 min easy jog with side-steps, carioca and backward running',
  'Leg swings × 10 each way, walking lunges with a twist × 6/side',
  'Build-up runs: 3 × 30 m at 50%, 70% and 90% pace',
  'A few easy passes or catches if the session uses a ball',
];
const COOLDOWN = ['3–5 min easy walking', 'Hip flexor, hamstring and calf stretches 30 s/side', 'Gentle neck and upper-back stretches', 'Rehydrate and refuel within an hour'];

const PROGRAMMES: Record<RugbyPosition, SessionTemplate[]> = {
  forward: [
    {
      key: 'f1', title: 'Strength — Scrum & Lower Body', weekday: 0,
      purpose: 'Heavy legs and back for scrummaging and mauling.',
      items: [I('bb_back_squat', 4, [4, 6], 150), I('deadlift', 3, [3, 5], 180), I('bulgarian_split_squat', 3, [6, 8], 90), I('rg_wall_scrum', 3, [20, 30], 60), I('rg_neck_iso', 2, [10, 15], 45), I('farmer_carry', 3, [30, 40], 90)],
    },
    {
      key: 'f2', title: 'Set Piece & Power', weekday: 1,
      purpose: 'Lineout skills, explosive jumping and driving low with the ball.',
      items: [I('rg_lineout_throw', 3, [10, 12], 60), I('rg_lineout_jump', 3, [5, 6], 90), I('jump_squat', 3, [5, 6], 90), I('rg_pick_and_go', 4, [5, 6], 90), I('rg_ruck_cleanout', 3, [5, 6], 90), I('rg_get_up_sprint', 4, [4, 5], 60)],
    },
    {
      key: 'f3', title: 'Strength — Upper Body & Contact', weekday: 3,
      purpose: 'Pressing and pulling strength for contact, and winning the ball.',
      items: [I('bb_bench_press', 4, [5, 6], 150), I('bb_row', 4, [6, 8], 120), I('pull_up', 3, [5, 8], 120), I('db_shoulder_press', 3, [8, 10], 90), I('rg_ball_rip', 3, [6, 8], 60), I('pallof_press', 3, [10, 12], 45)],
    },
    {
      key: 'f4', title: 'Conditioning & Contact Skills', weekday: 5,
      purpose: 'Repeat efforts with short rests — like a long phase of play.',
      items: [I('rg_shuttle', 2, [4, 5], 90), I('rg_tackle_shadow', 3, [6, 8], 60), I('rg_offload', 3, [6, 8], 60), I('bear_crawl', 3, [20, 30], 60), I('rg_bronco', 1, [1, 1], 120, 'Run once a fortnight to test fitness.'), I('rg_ball_twist', 2, [12, 16], 45)],
    },
  ],
  scrum_half: [
    {
      key: 's1', title: 'Speed & Passing', weekday: 0,
      purpose: 'First-step speed and fast, accurate passing off the ground.',
      items: [I('rg_accel_sprint', 2, [4, 5], 75), I('rg_sh_ground_pass', 4, [10, 12], 60, 'Half the reps passing left, half right.'), I('rg_pickup_sprint', 3, [4, 5], 75), I('rg_lateral_bound', 3, [6, 8], 60), I('rg_spin_pass', 3, [10, 12], 45)],
    },
    {
      key: 's2', title: 'Strength', weekday: 1,
      purpose: 'Strong, robust legs and upper body for a small, busy player.',
      items: [I('goblet_squat', 4, [6, 8], 120), I('single_leg_rdl_db', 3, [8, 10], 90), I('push_up', 3, [10, 15], 75), I('pull_up', 3, [5, 8], 90), I('nordic_curl', 3, [4, 6], 90), I('rg_neck_iso', 2, [10, 15], 45)],
    },
    {
      key: 's3', title: 'Kicking & Game Skills', weekday: 3,
      purpose: 'Box kicking, passing on the move and defence around the ruck.',
      items: [I('rg_sh_box_kick', 3, [8, 10], 60), I('rg_pass_on_run', 3, [6, 8], 60), I('rg_defensive_shuffle', 3, [6, 8], 60), I('rg_tackle_shadow', 3, [6, 8], 60), I('rg_ball_twist', 3, [12, 16], 45)],
    },
    {
      key: 's4', title: 'Repeat-Sprint Conditioning', weekday: 5,
      purpose: 'Getting to every breakdown: sprint, get up, sprint again.',
      items: [I('rg_get_up_sprint', 3, [5, 6], 60), I('rg_shuttle', 3, [4, 5], 75), I('rg_bronco', 1, [1, 1], 120, 'Run once a fortnight to test fitness.'), I('mountain_climber', 3, [20, 30], 45), I('side_plank', 2, [30, 45], 30)],
    },
  ],
  back: [
    {
      key: 'b1', title: 'Speed & Agility', weekday: 0,
      purpose: 'Acceleration, top speed and footwork to beat defenders.',
      items: [I('rg_accel_sprint', 2, [4, 5], 75), I('rg_flying_sprint', 1, [3, 4], 150), I('rg_bound', 3, [4, 5], 90), I('rg_lateral_bound', 3, [6, 8], 60), I('rg_sidestep', 3, [6, 8], 60)],
    },
    {
      key: 'b2', title: 'Strength & Power', weekday: 1,
      purpose: 'Leg power for speed, and hamstring strength to stay injury-free.',
      items: [I('bb_back_squat', 4, [4, 6], 150), I('bb_rdl', 3, [6, 8], 120), I('jump_squat', 3, [5, 6], 90), I('db_bench_press', 3, [6, 8], 90), I('pull_up', 3, [5, 8], 90), I('nordic_curl', 3, [4, 6], 90)],
    },
    {
      key: 'b3', title: 'Ball Skills', weekday: 3,
      purpose: 'Passing on the run, catching high balls, kicking and offloading.',
      items: [I('rg_spin_pass', 3, [10, 12], 45), I('rg_pass_on_run', 3, [6, 8], 60), I('rg_high_ball', 3, [8, 10], 60), I('rg_punt_kick', 3, [8, 10], 60, 'Practise with both feet.'), I('rg_offload', 3, [6, 8], 60)],
    },
    {
      key: 'b4', title: 'Conditioning & Defence', weekday: 5,
      purpose: 'Line speed in defence and the fitness to repeat it.',
      items: [I('rg_shuttle', 3, [4, 5], 75), I('rg_defensive_shuffle', 3, [6, 8], 60), I('rg_tackle_shadow', 3, [6, 8], 60), I('rg_bronco', 1, [1, 1], 120, 'Run once a fortnight to test fitness.'), I('rg_ball_twist', 2, [12, 16], 45), I('plank', 2, [30, 45], 30)],
    },
  ],
};

export interface RugbyContext {
  custom: Exercise[];
  equipment: UserEquipment[];
  profile: Profile | null;
}

export interface RugbySession extends PlanDay {
  purpose: string;
  /** Exercises swapped for one the user's equipment allows: original id → replacement id. */
  swaps: Record<string, string>;
  /** Ball drills in this session when the user has no rugby ball listed. */
  needsBall: boolean;
}

export const rugbySessionId = (pos: RugbyPosition, key: string) => `rugby-${pos}-${key}`;

/** Weekly programme for a position, adapted to the user's equipment and experience. */
export function rugbyProgramme(pos: RugbyPosition, ctx: RugbyContext): RugbySession[] {
  const beginner = ctx.profile?.experience === 'beginner';
  return PROGRAMMES[pos].map((t) => {
    const swaps: Record<string, string> = {};
    let needsBall = false;
    const used = new Set(t.items.map((it) => it.id));
    const exercises = t.items.flatMap((it, i) => {
      let ex = getExercise(it.id, ctx.custom);
      if (!ex) return [];
      if (ex.requires.includes('ball')) {
        if (!canPerform(ex.requires, ctx.equipment)) needsBall = true;
      } else if (!canPerform(ex.requires, ctx.equipment)) {
        // Pick a swap that isn't already in this session, so two lifts never become the same exercise.
        const alt = alternatives(ex, { ...ctx, strict: true }).find((a) => !used.has(a.id));
        if (!alt) return [];
        used.add(alt.id);
        swaps[ex.id] = alt.id;
        ex = alt;
      }
      const sets = beginner && it.sets >= 3 ? it.sets - 1 : it.sets;
      return [{ id: `${rugbySessionId(pos, t.key)}-${i}`, exerciseId: ex.id, sets, repsMin: it.reps[0], repsMax: it.reps[1], restSec: it.rest, notes: it.note ?? '' }];
    });
    return {
      id: rugbySessionId(pos, t.key),
      weekday: t.weekday,
      title: t.title,
      focus: 'custom' as const,
      exercises,
      warmup: WARMUP,
      cooldown: COOLDOWN,
      purpose: t.purpose,
      swaps,
      needsBall,
    };
  });
}

/** The programme as a regular weekly plan (fresh ids so it can be edited like any plan). */
export function rugbyPlan(pos: RugbyPosition, ctx: RugbyContext, newId: () => string): WorkoutPlan {
  const now = new Date().toISOString();
  return {
    id: newId(),
    name: `Rugby — ${POSITION_LABEL[pos]}`,
    split: 'custom',
    rationale: `A four-day rugby programme for ${POSITION_LABEL[pos].toLowerCase()}: two strength or power sessions, one skills session and one conditioning session each week. Fit it around team training and leave a rest day before matches.`,
    createdAt: now,
    updatedAt: now,
    days: rugbyProgramme(pos, ctx).map((s) => ({
      id: newId(),
      weekday: s.weekday,
      title: s.title,
      focus: s.focus,
      warmup: s.warmup,
      cooldown: s.cooldown,
      exercises: s.exercises.map((e) => ({ ...e, id: newId() })),
    })),
  };
}
