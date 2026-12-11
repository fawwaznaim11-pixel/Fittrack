import type { Difficulty, Exercise, ExerciseType, MuscleGroup, Pattern, Req, RugbyPosition, StressTag } from '../types';

// ───────────────────────── Rugby drills ─────────────────────────
// Rugby-specific exercises. Drills that need a ball require the 'ball' token (a rugby ball in
// the equipment list). Contact drills are shadow or partner-controlled versions only — live
// tackling should be coached.

const F: RugbyPosition = 'forward';
const S: RugbyPosition = 'scrum_half';
const B: RugbyPosition = 'back';
const ALL: RugbyPosition[] = [F, S, B];

interface Opts {
  secondary?: MuscleGroup[];
  stress?: StressTag[];
  timed?: boolean;
  unilateral?: boolean;
}

function R(
  id: string,
  name: string,
  positions: RugbyPosition[],
  muscle: MuscleGroup,
  pattern: Pattern,
  type: ExerciseType,
  difficulty: Difficulty,
  requires: Req[],
  reps: [number, number],
  instructions: string[],
  mistakes: string[],
  o: Opts = {},
): Exercise {
  return {
    id,
    name,
    muscle,
    pattern,
    type,
    difficulty,
    requires,
    reps,
    instructions,
    mistakes,
    secondary: o.secondary ?? [],
    stress: o.stress ?? [],
    timed: o.timed,
    unilateral: o.unilateral,
    sport: 'rugby',
    positions,
  };
}

export const RUGBY_EXERCISES: Exercise[] = [
  // ─────────────── With a ball ───────────────
  R('rg_spin_pass', 'Spin Pass (Wall or Partner)', ALL, 'full_body', 'power', 'compound', 'beginner', ['ball'], [10, 15],
    ['Stand side-on to a wall or partner 5–8 m away, ball held in both hands at hip height.', 'Turn your hips and shoulders towards the target and swing the ball across your body.', 'Release with your back hand rolling over the top of the ball so it spins, and follow through with both hands pointing at the target.', 'Catch the return with hands up and fingers spread, and pass back. Do half the reps passing left and half passing right.'],
    ['Passing only with the arms instead of turning the hips.', 'Hands too low at the catch, so the ball hits your chest.', 'Only practising your favourite side.'],
    { secondary: ['abs', 'shoulders'] }),
  R('rg_pass_on_run', 'Catch & Pass on the Run', [S, B], 'cardio', 'power', 'cardio', 'intermediate', ['ball'], [6, 10],
    ['Jog forward in a lane with a partner 5 m to your side (or pass to a wall as you move along it).', 'Show early hands to the side the ball is coming from and catch it in front of your chest.', 'Take no more than two steps, turn your hips and pass across to your partner.', 'Build up to running pace while keeping the ball in two hands.'],
    ['Catching into the body instead of with the hands.', 'Drifting across the field instead of running straight.', 'Slowing down to pass.'],
    { secondary: ['quads', 'shoulders'], stress: ['impact'] }),
  R('rg_sh_ground_pass', 'Scrum-Half Pass from the Ground', [S], 'full_body', 'power', 'compound', 'intermediate', ['ball'], [10, 15],
    ['Put the ball on the ground as if it is at the back of a ruck.', 'Step in with your back foot next to the ball and your front foot pointing at the target, knees bent and back flat.', 'Sweep the ball off the ground with both hands in one movement — no back-lift.', 'Push through the front foot and follow through with both hands at the target 8–12 m away.'],
    ['Picking the ball up before passing (an extra movement the defence can read).', 'Standing upright instead of staying low.', 'Feet pointing away from the target.'],
    { secondary: ['quads', 'shoulders', 'abs'], stress: ['spinal'] }),
  R('rg_sh_box_kick', 'Box Kick', [S], 'quads', 'power', 'compound', 'intermediate', ['ball'], [8, 12],
    ['Stand with your back to the target area, ball held upright in front of your kicking leg.', 'Drop the ball onto your foot with the point down and slightly angled.', 'Kick up and back over your shoulder, high enough to give your chasers time to arrive.', 'Land balanced and turn to follow the kick. Aim for height and hang time, not distance.'],
    ['Tossing the ball up instead of dropping it.', 'Leaning back so the kick goes long and flat.', 'Not checking where you are aiming before you kick.'],
    { secondary: ['hamstrings', 'abs'], unilateral: true }),
  R('rg_pickup_sprint', 'Ball Pick-Up & Sprint', [S, B], 'cardio', 'power', 'cardio', 'beginner', ['ball'], [4, 6],
    ['Put the ball on the ground 5 m in front of you.', 'Accelerate to it, bend your knees and scoop it up with both hands without slowing down.', 'Bring it into carry position and sprint 10–15 m.', 'Walk back to recover between reps.'],
    ['Stopping and bending at the waist to pick the ball up.', 'Carrying the ball loosely in one hand.', 'Not recovering fully between sprints.'],
    { secondary: ['quads', 'hamstrings'], stress: ['impact'] }),
  R('rg_punt_kick', 'Punt Kick', [B, S], 'quads', 'power', 'compound', 'intermediate', ['ball'], [8, 12],
    ['Hold the ball in front of you, angled slightly down and in line with your kicking leg.', 'Take one or two steps, then drop the ball on to your laces (do not throw it up).', 'Swing from the hip and kick through the ball with your toes pointed.', 'Follow through towards the target and land on your standing leg. Practise both feet.'],
    ['Throwing the ball up instead of dropping it.', 'Leaning back, which sends the ball high and short.', 'Looking up before you have kicked.'],
    { secondary: ['hamstrings', 'abs'], unilateral: true }),
  R('rg_high_ball', 'High-Ball Catch', [B], 'full_body', 'power', 'compound', 'intermediate', ['ball'], [8, 12],
    ['Have a partner kick the ball high, or throw it up high for yourself.', 'Watch the ball all the way down and move to get under it early.', 'Turn slightly side-on, reach up with arms making a basket and lift your leading knee for protection.', 'Bring the ball into your chest as you land and secure it with both arms.'],
    ['Waiting for the ball instead of attacking it.', 'Taking your eyes off the ball at the last moment.', 'Catching with straight, stiff arms.'],
    { secondary: ['shoulders', 'quads'], stress: ['impact', 'overhead'] }),
  R('rg_sidestep', 'Sidestep with Ball', [B, S], 'quads', 'power', 'cardio', 'intermediate', ['ball'], [6, 8],
    ['Place a cone 10 m ahead as the "defender". Carry the ball in two hands.', 'Run at the cone at three-quarter pace.', 'A metre before it, plant your outside foot wide and push hard off it to step the other way.', 'Accelerate away for 5 m. Alternate the side you step to.'],
    ['Stepping too early, so the defender has time to adjust.', 'Planting the foot under the body (no push sideways).', 'Losing pace after the step.'],
    { secondary: ['glutes', 'calves'], stress: ['impact', 'deep_knee'] }),
  R('rg_lineout_throw', 'Lineout Throw', [F], 'shoulders', 'power', 'compound', 'intermediate', ['ball'], [10, 15],
    ['Stand on a line with feet shoulder-width apart, facing a target 5–10 m away and above head height.', 'Hold the ball above and behind your head, one hand on each side, with the nose pointing at the target.', 'Bring it forward in one smooth movement, rolling your hands over the ball so it spins.', 'Follow through with both hands at the target and keep your feet still.'],
    ['Stepping forward as you throw.', 'Throwing with one arm.', 'Rushing the throw so it wobbles.'],
    { secondary: ['triceps', 'abs'], stress: ['overhead'] }),
  R('rg_lineout_jump', 'Lineout Jump & Catch', [F], 'quads', 'power', 'compound', 'intermediate', ['ball'], [6, 10],
    ['Stand with feet hip-width apart, knees soft, hands at chest height.', 'Have a partner throw the ball above your head (or toss it up for yourself).', 'Dip and jump straight up, driving both arms overhead to catch at the top of the jump.', 'Bring the ball down to your chest and land softly on both feet with knees bent.'],
    ['Jumping forward instead of straight up.', 'Landing with straight legs.', 'Bringing the ball down to one side, where it can be ripped.'],
    { secondary: ['glutes', 'calves', 'shoulders'], stress: ['impact', 'overhead'] }),
  R('rg_pick_and_go', 'Pick & Go Drive', [F], 'quads', 'squat', 'compound', 'intermediate', ['ball'], [6, 8],
    ['Put the ball on the ground in front of you.', 'Bend your knees, keep your back flat and pick the ball up close to the ground.', 'Tuck it into your chest with both arms and drive forward low and hard for 5 m, taking short, powerful steps.', 'Place the ball back on the ground behind you as if presenting it, then walk back.'],
    ['Standing up straight after picking up the ball.', 'Long strides that reduce leg drive.', 'Carrying the ball away from the body.'],
    { secondary: ['glutes', 'hamstrings', 'abs'], stress: ['spinal'] }),
  R('rg_ball_rip', 'Ball Rip & Protect (Partner)', [F], 'back', 'h_pull', 'compound', 'intermediate', ['ball'], [6, 10],
    ['Partner holds the ball tight to their chest in a strong, low stance.', 'Get your hands on the ball — one on top, one underneath.', 'Twist and pull the ball sharply towards your hip in one movement to rip it free.', 'Swap roles each rep. The ball carrier works on protecting the ball by turning their body and keeping elbows tight.'],
    ['Pulling straight back instead of twisting.', 'Grabbing the opponent instead of the ball.', 'Standing too upright and getting pushed off balance.'],
    { secondary: ['forearms', 'biceps', 'abs'] }),
  R('rg_offload', 'Offload in Contact', [F, B], 'full_body', 'power', 'compound', 'intermediate', ['ball'], [8, 12],
    ['A partner holds a tackle pad or stands as a soft "defender". A support runner stands just behind your shoulder.', 'Carry the ball in two hands into the pad, dipping your shoulder and keeping your legs driving.', 'As you make contact, free your arms and pop the ball up to the support runner.', 'Keep the pass short and soft so it is easy to catch.'],
    ['Offloading blindly without seeing the support runner.', 'Throwing the ball too hard over a short distance.', 'Going into contact upright.'],
    { secondary: ['shoulders', 'quads'] }),
  R('rg_ball_twist', 'Rugby Ball Russian Twist', ALL, 'abs', 'core', 'isolation', 'beginner', ['ball'], [10, 16],
    ['Sit with knees bent and heels on the floor, leaning back about 45°.', 'Hold the ball in both hands in front of your chest.', 'Rotate your shoulders and touch the ball to the floor beside one hip, then the other.', 'Each side counts as one rep. Lift your feet to make it harder.'],
    ['Moving only the arms instead of the shoulders.', 'Rounding the lower back.', 'Going too fast to control.'],
    { secondary: ['abs'] }),
  R('rg_ball_place', 'Tackle Fall & Ball Placement', ALL, 'full_body', 'core', 'compound', 'beginner', ['ball'], [6, 10],
    ['Carry the ball in two hands and walk forward.', 'Go down onto your side under control as if tackled, landing on the side of your body, not your elbow.', 'Turn your back towards the "opposition" and place the ball long behind you with both hands.', 'Get back to your feet quickly. Alternate sides.'],
    ['Landing on an outstretched arm.', 'Placing the ball short, close to your body.', 'Getting up slowly.'],
    { secondary: ['abs', 'shoulders'] }),

  // ─────────────── Without a ball ───────────────
  R('rg_accel_sprint', 'Acceleration Sprint (10–20 m)', ALL, 'cardio', 'power', 'cardio', 'beginner', [], [3, 5],
    ['Start in a split stance with your weight on the front foot, body leaning forward.', 'Drive hard off both feet, pushing the ground back behind you with powerful arm swings.', 'Stay low for the first 5–10 m and rise gradually into upright running.', 'Walk back slowly. Rest fully (60–90 s) so every sprint is at full speed.'],
    ['Standing up straight in the first steps.', 'Short, choppy arm swings.', 'Not resting enough, which turns speed work into fitness work.'],
    { secondary: ['quads', 'glutes', 'hamstrings', 'calves'], stress: ['impact'] }),
  R('rg_flying_sprint', 'Flying 30 m Sprint', [B], 'cardio', 'power', 'cardio', 'intermediate', [], [3, 4],
    ['Mark a 20 m build-up zone and a 30 m sprint zone.', 'Build up speed gradually through the first 20 m.', 'Hit top speed as you enter the sprint zone and hold it, staying tall and relaxed.', 'Walk back and rest 2–3 minutes between reps.'],
    ['Tensing the shoulders and face.', 'Over-striding (landing with the foot far in front of the body).', 'Starting the next rep before you have recovered.'],
    { secondary: ['hamstrings', 'glutes', 'calves'], stress: ['impact'] }),
  R('rg_shuttle', 'Shuttle Run (5-10-15 m)', ALL, 'cardio', 'cardio', 'cardio', 'beginner', [], [4, 6],
    ['Place cones at 0, 5, 10 and 15 m.', 'Sprint to 5 m and back, then 10 m and back, then 15 m and back. That is one rep.', 'Plant your outside foot and turn low at each cone.', 'Rest 45–60 s between reps.'],
    ['Turning upright with a wide, slow circle.', 'Not touching the line.', 'Starting too fast and fading badly.'],
    { secondary: ['quads', 'calves'], stress: ['impact'] }),
  R('rg_bronco', 'Bronco Conditioning Run', ALL, 'cardio', 'cardio', 'cardio', 'intermediate', [], [1, 1],
    ['Place cones at 0, 20, 40 and 60 m.', 'Run to 20 m and back, 40 m and back, then 60 m and back. That is one set of 240 m.', 'Complete five sets in a row without stopping (1,200 m in total) as fast as you can.', 'Write down your time and try to beat it every few weeks.'],
    ['Going out too fast on the first set.', 'Turning wide at the cones.', 'Not recording your time.'],
    { secondary: ['quads', 'calves'], stress: ['impact'] }),
  R('rg_get_up_sprint', 'Get-Up & Sprint', ALL, 'full_body', 'power', 'cardio', 'beginner', [], [4, 6],
    ['Lie face down on the ground.', 'On "go", push up and get to your feet as fast as you can.', 'Sprint 10 m straight away.', 'Walk back and repeat. Mix in starting on your back or side.'],
    ['Getting up in several small steps instead of one quick movement.', 'Standing up fully before you start running.', 'Not resting between reps.'],
    { secondary: ['chest', 'quads', 'abs'], stress: ['impact'] }),
  R('rg_tackle_shadow', 'Tackle Technique (Shadow)', ALL, 'full_body', 'lunge', 'compound', 'beginner', [], [6, 10],
    ['Stand a metre from a tackle bag, a pad or an imaginary ball carrier.', 'Shorten your steps, sink your hips and get your head up, with your eyes on the target\'s hips.', 'Step in close with the leading leg, put your cheek to cheek (head to the side, never in front) and drive your shoulder through.', 'Wrap both arms and keep your legs driving for two steps. No live contact unless a coach is running the drill.'],
    ['Head in front of the ball carrier (dangerous).', 'Diving at the target instead of stepping in close.', 'Arms not wrapping.'],
    { secondary: ['quads', 'glutes', 'shoulders'], stress: ['deep_knee'] }),
  R('rg_wall_scrum', 'Wall Scrum Hold', [F], 'full_body', 'squat', 'compound', 'intermediate', [], [15, 30],
    ['Face a sturdy wall (or a padded post) and put your shoulders against it with your arms by your sides or bound to a partner.', 'Walk your feet back until your back is flat and level with your hips, knees bent at about 90–120°.', 'Keep your head up and neck in line with your spine — never let it drop.', 'Push through the balls of your feet and hold the position for the set time.'],
    ['Hips higher than shoulders.', 'Rounded back or head dropped.', 'Feet too close to the wall.'],
    { secondary: ['quads', 'glutes', 'abs'], timed: true, stress: ['spinal'] }),
  R('rg_neck_iso', 'Neck Isometric Hold', [F, S, B], 'shoulders', 'core', 'isolation', 'beginner', [], [10, 20],
    ['Sit or stand tall with your head in a neutral position.', 'Put your hand on your forehead and push your head into your hand gently while not letting it move.', 'Hold for the set time, then repeat on the back and each side of your head.', 'Start gently (about half effort). Stop if you feel pain, tingling or dizziness.'],
    ['Letting the head move.', 'Pushing as hard as possible from the start.', 'Holding your breath.'],
    { secondary: ['shoulders'], timed: true }),
  R('rg_bound', 'Bounding', [B, S], 'quads', 'power', 'compound', 'intermediate', [], [4, 6],
    ['Start with a short run-up.', 'Push off one leg and drive the other knee up and forward, covering as much distance as you can in the air.', 'Land on the front foot and push straight off again with the other leg.', 'Do 6–8 contacts per rep and walk back to recover.'],
    ['Short, quick steps (it should be long and powerful).', 'Landing heavily on the heel.', 'Arms not helping to drive.'],
    { secondary: ['glutes', 'hamstrings', 'calves'], stress: ['impact'] }),
  R('rg_lateral_bound', 'Lateral Bound', [B, S], 'glutes', 'power', 'compound', 'beginner', [], [6, 10],
    ['Stand on your right leg with a slight bend in the knee.', 'Push off sideways and jump to the left.', 'Land on your left leg, absorb the landing and hold for a second.', 'Bound back to the right. Each landing is one rep.'],
    ['Knee caving inwards on landing.', 'Bouncing out of the landing without control.', 'Jumping forward instead of sideways.'],
    { secondary: ['quads', 'calves'], stress: ['impact'], unilateral: true }),
  R('rg_defensive_shuffle', 'Defensive Line Shuffle & Drop Step', [B, S], 'quads', 'lunge', 'cardio', 'beginner', [], [6, 8],
    ['Set two cones 5 m apart. Start in a low defensive stance between them.', 'Shuffle sideways to one cone without crossing your feet.', 'Drop step (turn the hips and step back at 45°) and then sprint forward 5 m to "close down" an attacker.', 'Walk back and repeat to the other side.'],
    ['Crossing the feet while shuffling.', 'Standing up tall.', 'Turning the shoulders square to the side line.'],
    { secondary: ['glutes', 'calves'], stress: ['impact'] }),
  R('rg_ruck_cleanout', 'Ruck Clear-Out Drive', [F], 'full_body', 'squat', 'compound', 'intermediate', [], [6, 8],
    ['Stand over an imaginary ruck (or a tackle bag on the ground).', 'Lower your hips below your shoulders with a flat back and your head up.', 'Drive forward and slightly up through the target for 2–3 m with short, powerful steps.', 'Stay on your feet. With a partner holding a pad, keep the effort controlled.'],
    ['Diving off your feet.', 'Head down.', 'Hips higher than shoulders.'],
    { secondary: ['quads', 'glutes', 'shoulders'], stress: ['spinal'] }),
];

export const POSITION_LABEL: Record<RugbyPosition, string> = {
  forward: 'Forwards',
  scrum_half: 'Scrum-half',
  back: 'Backline',
};

export const POSITION_SUB: Record<RugbyPosition, string> = {
  forward: 'Props, hooker, locks, back row',
  scrum_half: 'Number 9',
  back: 'Fly-half, centres, wings, fullback',
};

export const POSITION_FOCUS: Record<RugbyPosition, { summary: string; focus: string[] }> = {
  forward: {
    summary: 'Forwards win the scrum, lineout and breakdown. They need strength, power and the fitness to keep working in contact.',
    focus: ['Heavy lower-body and pulling strength for the scrum and maul', 'Lineout throwing, jumping and catching', 'Pick & go, ruck clear-outs and ball security', 'Neck strength to protect you in contact'],
  },
  scrum_half: {
    summary: 'The scrum-half is the link between forwards and backs: always close to the ball, passing and kicking quickly under pressure.',
    focus: ['Fast, accurate passing off the ground to both sides', 'Box kicking under pressure', 'Short acceleration and getting up off the ground quickly', 'Repeat-sprint fitness to reach every breakdown'],
  },
  back: {
    summary: 'Backs create and finish chances. They need top-end speed, agility and reliable handling and kicking skills.',
    focus: ['Acceleration and top speed', 'Footwork: sidestep and lateral power', 'Passing on the run, high-ball catching and kicking', 'Defensive line speed and tackle technique'],
  },
};
