// Generates the rugby drill illustrations in public/rugby/<id>/{0,1}.svg (start and end positions).
// Each figure is posed with joint angles, so the drawings stay consistent and are easy to adjust.
// Usage: npm run rugby:art
import { mkdirSync, writeFileSync } from 'node:fs';

// ───────────────────────── Model ─────────────────────────

/** Angles in degrees. Limbs: 0 = straight down, +90 = pointing forward (the way the figure faces). */
interface Leg { thigh: number; shin: number; foot?: number }
interface Arm { upper: number; fore: number }
interface Fig {
  x: number;
  /** Torso: 0 = upright, +90 = leaning fully forward, negative = leaning back. */
  torso: number;
  head?: number;
  near: { leg: Leg; arm: Arm };
  far: { leg: Leg; arm: Arm };
  facing?: 1 | -1;
  /** Seen from the front: both sides drawn in full colour, "forward" means to the figure's side. */
  front?: boolean;
  /** Partner or target figure, drawn faintly. */
  ghost?: boolean;
  /** Height off the ground (jumps). */
  air?: number;
}
type BallAt = 'hands' | 'nearHand' | 'chest' | 'nearFoot' | [number, number];
interface Ball { at: BallAt; fig?: number; rot?: number; dx?: number; dy?: number }
type Prop =
  | { kind: 'cone'; x: number }
  | { kind: 'wall'; x: number }
  | { kind: 'bag'; x: number; w?: number; h?: number; lying?: boolean }
  | { kind: 'arrow'; from: [number, number]; to: [number, number]; curve?: number }
  | { kind: 'path'; from: [number, number] | 'ball'; to: [number, number]; lift?: number }
  | { kind: 'airball'; at: [number, number]; rot?: number }
  | { kind: 'text'; x: number; text: string };
interface Frame { figs: Fig[]; ball?: Ball; props?: Prop[] }

const W = 240, H = 160, GROUND = 140;
const L = { torso: 38, neck: 5, head: 8.5, upper: 18, fore: 16, thigh: 22, shin: 22, foot: 8 };
const C = { bg: '#141619', ground: '#2b2f35', body: '#e9ebee', far: '#80868f', ghost: '#454b53', ball: '#c6f432', seam: '#4b5d00', prop: '#3a3f46', guide: '#8a9099' };

const rad = (d: number) => (d * Math.PI) / 180;
type P = [number, number];

interface Pose {
  hip: P; shoulder: P; head: P;
  near: { knee: P; ankle: P; toe: P; elbow: P; hand: P };
  far: { knee: P; ankle: P; toe: P; elbow: P; hand: P };
}

function solve(f: Fig): Pose {
  const s = f.facing ?? 1;
  const at = (o: P, len: number, ang: number, up = false): P => [o[0] + s * len * Math.sin(rad(ang)), o[1] + (up ? -1 : 1) * len * Math.cos(rad(ang))];
  const hip: P = [0, 0];
  const shoulder = at(hip, L.torso, f.torso, true);
  const head = at(shoulder, L.neck + L.head, f.torso + (f.head ?? 0), true);
  const side = (leg: Leg, arm: Arm) => {
    const knee = at(hip, L.thigh, leg.thigh);
    const ankle = at(knee, L.shin, leg.shin);
    const toe = at(ankle, L.foot, 90 + (leg.foot ?? 0));
    const elbow = at(shoulder, L.upper, arm.upper);
    const hand = at(elbow, L.fore, arm.fore);
    return { knee, ankle, toe, elbow, hand };
  };
  const pose: Pose = { hip, shoulder, head, near: side(f.near.leg, f.near.arm), far: side(f.far.leg, f.far.arm) };
  // Put the lowest point on the ground (or in the air for jumps), then move to x.
  const pts: P[] = [hip, shoulder, pose.near.knee, pose.near.ankle, pose.near.toe, pose.far.knee, pose.far.ankle, pose.far.toe, pose.near.hand, pose.far.hand];
  const dy = GROUND - 3.5 - Math.max(...pts.map((p) => p[1])) - (f.air ?? 0);
  const mv = (p: P): P => [p[0] + f.x, p[1] + dy];
  const ms = (o: Pose['near']) => ({ knee: mv(o.knee), ankle: mv(o.ankle), toe: mv(o.toe), elbow: mv(o.elbow), hand: mv(o.hand) });
  return { hip: mv(hip), shoulder: mv(shoulder), head: mv(head), near: ms(pose.near), far: ms(pose.far) };
}

const line = (pts: P[], color: string, w: number) => `<polyline points="${pts.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;

function drawFig(f: Fig, p: Pose): string {
  const body = f.ghost ? C.ghost : C.body;
  const far = f.ghost ? C.ghost : f.front ? C.body : C.far;
  const limb = (o: Pose['near'], col: string) => line([p.hip, o.knee, o.ankle, o.toe], col, 6.5);
  const arm = (o: Pose['near'], col: string) => line([p.shoulder, o.elbow, o.hand], col, 5.5);
  return [
    arm(p.far, far),
    limb(p.far, far),
    line([p.hip, p.shoulder], body, 9),
    `<circle cx="${p.head[0].toFixed(1)}" cy="${p.head[1].toFixed(1)}" r="${L.head}" fill="${body}"/>`,
    limb(p.near, body),
    arm(p.near, body),
  ].join('');
}

function drawBall([x, y]: P, rot = -25): string {
  return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot})"><ellipse rx="8.5" ry="5.2" fill="${C.ball}"/><path d="M-4 0H4M-2 -1.6v3.2M0 -1.6v3.2M2 -1.6v3.2" stroke="${C.seam}" stroke-width="1" stroke-linecap="round"/></g>`;
}

function ballPos(b: Ball, poses: Pose[], figs: Fig[]): P {
  const p = poses[b.fig ?? 0];
  const s = figs[b.fig ?? 0].facing ?? 1;
  let at: P;
  if (Array.isArray(b.at)) at = b.at;
  else if (b.at === 'hands') at = [(p.near.hand[0] + p.far.hand[0]) / 2, (p.near.hand[1] + p.far.hand[1]) / 2];
  else if (b.at === 'nearHand') at = p.near.hand;
  else if (b.at === 'nearFoot') at = [p.near.toe[0], p.near.toe[1] - 7];
  else at = [p.hip[0] + (p.shoulder[0] - p.hip[0]) * 0.65 + s * 9, p.hip[1] + (p.shoulder[1] - p.hip[1]) * 0.65];
  return [at[0] + (b.dx ?? 0), at[1] + (b.dy ?? 0)];
}

function arrowHead(to: P, from: P, col: string) {
  const a = Math.atan2(to[1] - from[1], to[0] - from[0]);
  const l = 6;
  const p1: P = [to[0] - l * Math.cos(a - 0.5), to[1] - l * Math.sin(a - 0.5)];
  const p2: P = [to[0] - l * Math.cos(a + 0.5), to[1] - l * Math.sin(a + 0.5)];
  return line([p1, to, p2], col, 1.8);
}

function drawProp(pr: Prop, ball: P | null): string {
  switch (pr.kind) {
    case 'cone':
      return `<path d="M${pr.x - 6} ${GROUND} L${pr.x} ${GROUND - 13} L${pr.x + 6} ${GROUND} Z" fill="${C.guide}" opacity=".7"/>`;
    case 'wall':
      return `<rect x="${pr.x}" y="${GROUND - 105}" width="10" height="105" rx="2" fill="${C.prop}"/>`;
    case 'bag': {
      const w = pr.w ?? (pr.lying ? 46 : 18), h = pr.h ?? (pr.lying ? 16 : 62);
      return `<rect x="${pr.x - w / 2}" y="${GROUND - h}" width="${w}" height="${h}" rx="${Math.min(w, h) / 2.2}" fill="${C.prop}"/>`;
    }
    case 'text':
      return `<text x="${pr.x}" y="${GROUND + 18}" font-family="Inter, Arial, sans-serif" font-size="9" fill="${C.guide}" text-anchor="middle">${pr.text}</text>`;
    case 'airball':
      return drawBall(pr.at, pr.rot);
    case 'arrow': {
      const [a, b] = [pr.from, pr.to];
      if (!pr.curve) return line([a, b], C.guide, 1.8).replace('/>', ' stroke-dasharray="4 4"/>') + arrowHead(b, a, C.guide);
      const m: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - pr.curve];
      return `<path d="M${a[0]} ${a[1]} Q${m[0]} ${m[1]} ${b[0]} ${b[1]}" fill="none" stroke="${C.guide}" stroke-width="1.8" stroke-dasharray="4 4"/>` + arrowHead(b, m, C.guide);
    }
    case 'path': {
      const a = pr.from === 'ball' ? ball! : pr.from;
      const b = pr.to;
      const m: P = [(a[0] + b[0]) / 2, Math.min(a[1], b[1]) - (pr.lift ?? 20)];
      return `<path d="M${a[0].toFixed(1)} ${a[1].toFixed(1)} Q${m[0].toFixed(1)} ${m[1].toFixed(1)} ${b[0]} ${b[1]}" fill="none" stroke="${C.ball}" stroke-width="1.6" stroke-dasharray="3 4" opacity=".8"/>`;
    }
  }
}

function render(fr: Frame): string {
  const poses = fr.figs.map(solve);
  const ball = fr.ball ? ballPos(fr.ball, poses, fr.figs) : null;
  const props = fr.props ?? [];
  const back = props.filter((p) => p.kind === 'wall' || p.kind === 'bag' || p.kind === 'cone' || p.kind === 'text');
  const front = props.filter((p) => !back.includes(p));
  const order = fr.figs.map((f, i) => ({ f, p: poses[i] })).sort((a, b) => Number(!a.f.ghost) - Number(!b.f.ghost));
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W * 2}" height="${H * 2}">`,
    `<rect width="${W}" height="${H}" fill="${C.bg}"/>`,
    `<line x1="0" y1="${GROUND}" x2="${W}" y2="${GROUND}" stroke="${C.ground}" stroke-width="2"/>`,
    ...back.map((p) => drawProp(p, ball)),
    ...order.map(({ f, p }) => drawFig(f, p)),
    ...front.filter((p) => p.kind === 'path').map((p) => drawProp(p, ball)),
    ball ? drawBall(ball, fr.ball!.rot) : '',
    ...front.filter((p) => p.kind !== 'path').map((p) => drawProp(p, ball)),
    '</svg>',
  ].join('');
}

// ───────────────────────── Pose helpers ─────────────────────────

const leg = (thigh: number, shin: number, foot = 0): Leg => ({ thigh, shin, foot });
const arm = (upper: number, fore: number): Arm => ({ upper, fore });
const fig = (x: number, torso: number, nl: Leg, na: Arm, fl: Leg, fa: Arm, extra: Partial<Fig> = {}): Fig => ({ x, torso, near: { leg: nl, arm: na }, far: { leg: fl, arm: fa }, ...extra });

const stand = (x: number, extra: Partial<Fig> = {}) => fig(x, 0, leg(3, 3), arm(8, 12), leg(-3, -3), arm(-6, 0), extra);
/** Running stride, carrying the ball in two hands at the chest. */
const runCarry = (x: number, phase: 0 | 1, extra: Partial<Fig> = {}) =>
  phase === 0
    ? fig(x, 12, leg(55, 8), arm(25, 100), leg(-30, -80, 20), arm(30, 105), extra)
    : fig(x, 12, leg(-28, -75, 20), arm(25, 100), leg(52, 5), arm(30, 105), extra);
/** Sprinting with arms driving. */
const sprint = (x: number, phase: 0 | 1, torso = 12, extra: Partial<Fig> = {}) =>
  phase === 0
    ? fig(x, torso, leg(60, 10), arm(-45, 40), leg(-30, -85, 20), arm(55, 145), extra)
    : fig(x, torso, leg(-30, -85, 20), arm(55, 145), leg(60, 10), arm(-45, 40), extra);
const target = (x: number) => fig(x, 0, leg(3, 3), arm(55, 150), leg(-3, -3), arm(60, 155), { ghost: true, facing: -1 });

// ───────────────────────── Drills ─────────────────────────

const ART: Record<string, [Frame, Frame]> = {
  rg_spin_pass: [
    { figs: [fig(80, 15, leg(25, -8), arm(-20, 20), leg(-18, -28), arm(-28, 18)), target(205)], ball: { at: 'hands', rot: -10 } },
    { figs: [fig(82, 8, leg(20, -5), arm(78, 85), leg(-15, -22), arm(72, 82)), target(205)], ball: { at: [168, 78], rot: -5 }, props: [{ kind: 'path', from: [112, 86], to: [160, 78], lift: 8 }] },
  ],
  rg_pass_on_run: [
    { figs: [runCarry(70, 0)], ball: { at: 'hands' }, props: [{ kind: 'arrow', from: [40, GROUND + 9], to: [110, GROUND + 9] }] },
    { figs: [fig(120, 10, leg(-28, -75, 20), arm(80, 88), leg(52, 5), arm(75, 85))], ball: { at: [205, 70] }, props: [{ kind: 'path', from: [150, 82], to: [198, 70], lift: 10 }, { kind: 'arrow', from: [90, GROUND + 9], to: [160, GROUND + 9] }] },
  ],
  rg_sh_ground_pass: [
    { figs: [fig(85, 68, leg(78, -12), arm(8, 18), leg(25, -25), arm(14, 22))], ball: { at: 'hands', dy: 2, rot: 0 } },
    { figs: [fig(100, 35, leg(62, 2), arm(80, 85), leg(-40, -72, 25), arm(74, 82))], ball: { at: [195, 88] }, props: [{ kind: 'path', from: [135, 100], to: [188, 88], lift: 10 }] },
  ],
  rg_sh_box_kick: [
    { figs: [fig(150, 4, leg(3, 3), arm(35, 115), leg(-3, -3), arm(40, 118), { facing: -1 })], ball: { at: 'hands', rot: 70 } },
    { figs: [fig(150, -8, leg(105, 110), arm(-50, -20), leg(-4, -4), arm(70, 120), { facing: -1, head: -10 })], ball: { at: [170, 22], rot: 40 }, props: [{ kind: 'path', from: [112, 72], to: [165, 26], lift: 40 }] },
  ],
  rg_pickup_sprint: [
    { figs: [fig(70, 55, leg(72, -8), arm(10, 25), leg(-25, -60, 20), arm(15, 30))], ball: { at: 'hands', dy: 2, rot: 0 } },
    { figs: [runCarry(150, 1)], ball: { at: 'hands' }, props: [{ kind: 'arrow', from: [70, GROUND + 9], to: [200, GROUND + 9] }] },
  ],
  rg_punt_kick: [
    { figs: [fig(90, 5, leg(-25, -55, 10), arm(48, 62), leg(8, 2), arm(42, 58))], ball: { at: 'hands', rot: 15 } },
    { figs: [fig(95, -10, leg(100, 98), arm(-45, -30), leg(-2, -2), arm(95, 110))], ball: { at: [200, 25], rot: -30 }, props: [{ kind: 'path', from: [140, 60], to: [195, 28], lift: 25 }] },
  ],
  rg_high_ball: [
    { figs: [fig(110, -5, leg(4, 4), arm(160, 170), leg(-4, -4), arm(165, 172), { head: -25 })], ball: { at: 'hands', dy: -40, rot: -40 }, props: [{ kind: 'arrow', from: [128, 6], to: [124, 18] }] },
    { figs: [fig(110, 5, leg(85, -5), arm(30, 110), leg(2, 2), arm(35, 112), { air: 6 })], ball: { at: 'chest' } },
  ],
  rg_sidestep: [
    { figs: [runCarry(60, 0)], ball: { at: 'hands' }, props: [{ kind: 'cone', x: 150 }, { kind: 'arrow', from: [40, GROUND + 9], to: [120, GROUND + 9] }] },
    { figs: [fig(170, 18, leg(45, 40), arm(25, 100), leg(-20, -50, 15), arm(30, 105))], ball: { at: 'hands' }, props: [{ kind: 'cone', x: 150 }, { kind: 'arrow', from: [110, GROUND + 9], to: [215, GROUND + 9], curve: 18 }] },
  ],
  rg_lineout_throw: [
    { figs: [fig(90, -6, leg(6, 6), arm(165, 215), leg(-6, -6), arm(160, 210))], ball: { at: 'hands', rot: -60 } },
    { figs: [fig(92, 6, leg(6, 6), arm(120, 112), leg(-6, -6), arm(115, 108))], ball: { at: [200, 30], rot: -15 }, props: [{ kind: 'path', from: [128, 50], to: [193, 32], lift: 14 }] },
  ],
  rg_lineout_jump: [
    { figs: [fig(110, 25, leg(58, -22), arm(-30, -15), leg(52, -26), arm(-25, -10))] },
    { figs: [fig(110, -2, leg(6, 6, 30), arm(160, 165), leg(-4, -4, 30), arm(158, 163), { air: 6 })], ball: { at: 'hands', dy: -6, rot: 0 } },
  ],
  rg_pick_and_go: [
    { figs: [fig(80, 65, leg(68, -18), arm(10, 22), leg(38, -25), arm(16, 26))], ball: { at: 'hands', dy: 2, rot: 0 } },
    { figs: [fig(140, 50, leg(62, 10), arm(15, 110), leg(-38, -55, 20), arm(20, 112))], ball: { at: 'chest', dx: 2 }, props: [{ kind: 'arrow', from: [80, GROUND + 9], to: [200, GROUND + 9] }] },
  ],
  rg_ball_rip: [
    { figs: [fig(95, 30, leg(40, -10), arm(80, 92), leg(-15, -30), arm(75, 88)), fig(150, 15, leg(25, -10), arm(20, 110), leg(-15, -25), arm(25, 112), { facing: -1, ghost: true })], ball: { at: 'chest', fig: 1 } },
    { figs: [fig(90, 25, leg(40, -10), arm(-15, 30), leg(-20, -35), arm(-10, 35)), fig(150, 15, leg(25, -10), arm(40, 80), leg(-15, -25), arm(45, 85), { facing: -1, ghost: true })], ball: { at: 'hands', rot: 10 } },
  ],
  rg_offload: [
    { figs: [fig(100, 35, leg(55, 0), arm(20, 105), leg(-30, -55, 15), arm(25, 108)), fig(40, 10, leg(40, 0), arm(30, 60), leg(-25, -60), arm(-30, 20), { ghost: true })], ball: { at: 'chest' }, props: [{ kind: 'bag', x: 150 }] },
    { figs: [fig(108, 30, leg(55, 0), arm(-60, -120), leg(-30, -55, 15), arm(-50, -115)), fig(55, 10, leg(40, 0), arm(70, 140), leg(-25, -60), arm(75, 145), { ghost: true })], ball: { at: [72, 50], rot: 20 }, props: [{ kind: 'bag', x: 150 }, { kind: 'path', from: [98, 62], to: [78, 52], lift: 10 }] },
  ],
  rg_ball_twist: [
    { figs: [fig(110, -45, leg(118, 25), arm(15, 30), leg(112, 22), arm(22, 35))], ball: { at: 'hands', rot: 10 } },
    { figs: [fig(110, -45, leg(118, 25), arm(70, 120), leg(112, 22), arm(75, 122))], ball: { at: 'hands', rot: -20 }, props: [{ kind: 'arrow', from: [130, 118], to: [128, 84], curve: -14 }] },
  ],
  rg_ball_place: [
    { figs: [fig(70, 6, leg(25, 10), arm(20, 105), leg(-20, -25), arm(25, 108))], ball: { at: 'chest' }, props: [{ kind: 'arrow', from: [40, GROUND + 9], to: [110, GROUND + 9] }] },
    { figs: [fig(150, 92, leg(-95, -100), arm(-95, -100), leg(-88, -105), arm(-85, -95), { head: -5 })], ball: { at: 'hands', dx: -6, rot: 0 } },
  ],
  rg_accel_sprint: [
    { figs: [fig(60, 45, leg(62, -15), arm(-40, 15), leg(-18, -40, 30), arm(55, 135))], props: [{ kind: 'cone', x: 40 }, { kind: 'text', x: 40, text: '0 m' }, { kind: 'cone', x: 215 }, { kind: 'text', x: 215, text: '20 m' }] },
    { figs: [fig(130, 38, leg(-35, -55, 25), arm(55, 135), leg(78, 15), arm(-40, 15))], props: [{ kind: 'cone', x: 40 }, { kind: 'cone', x: 215 }, { kind: 'arrow', from: [70, GROUND + 9], to: [190, GROUND + 9] }] },
  ],
  rg_flying_sprint: [
    { figs: [sprint(70, 0, 8)], props: [{ kind: 'cone', x: 110 }, { kind: 'text', x: 60, text: 'build up' }, { kind: 'arrow', from: [30, GROUND + 6], to: [100, GROUND + 6] }] },
    { figs: [sprint(170, 1, 6)], props: [{ kind: 'cone', x: 110 }, { kind: 'text', x: 175, text: '30 m flat out' }, { kind: 'arrow', from: [120, GROUND + 6], to: [230, GROUND + 6] }] },
  ],
  rg_shuttle: [
    { figs: [sprint(100, 0, 15)], props: [{ kind: 'cone', x: 30 }, { kind: 'cone', x: 90 }, { kind: 'cone', x: 150 }, { kind: 'cone', x: 210 }, { kind: 'text', x: 90, text: '5 m' }, { kind: 'text', x: 150, text: '10 m' }, { kind: 'text', x: 210, text: '15 m' }] },
    { figs: [fig(160, 40, leg(70, -10), arm(30, 35), leg(-20, -60, 20), arm(-40, 10), { facing: -1 })], props: [{ kind: 'cone', x: 30 }, { kind: 'cone', x: 90 }, { kind: 'cone', x: 150 }, { kind: 'cone', x: 210 }, { kind: 'arrow', from: [160, GROUND + 9], to: [60, GROUND + 9] }] },
  ],
  rg_bronco: [
    { figs: [sprint(80, 0, 10)], props: [{ kind: 'cone', x: 20 }, { kind: 'cone', x: 90 }, { kind: 'cone', x: 155 }, { kind: 'cone', x: 220 }, { kind: 'text', x: 90, text: '20 m' }, { kind: 'text', x: 155, text: '40 m' }, { kind: 'text', x: 220, text: '60 m' }] },
    { figs: [sprint(150, 1, 10, { facing: -1 })], props: [{ kind: 'cone', x: 20 }, { kind: 'cone', x: 90 }, { kind: 'cone', x: 155 }, { kind: 'cone', x: 220 }, { kind: 'text', x: 120, text: '× 5 sets' }, { kind: 'arrow', from: [215, GROUND + 6], to: [60, GROUND + 6] }] },
  ],
  rg_get_up_sprint: [
    { figs: [fig(95, 88, leg(-88, -88, -70), arm(2, 2), leg(-90, -90, -70), arm(-2, -2), { head: -10 })] },
    { figs: [fig(150, 40, leg(-35, -55, 25), arm(55, 135), leg(75, 12), arm(-40, 15))], props: [{ kind: 'arrow', from: [90, GROUND + 9], to: [215, GROUND + 9] }] },
  ],
  rg_tackle_shadow: [
    { figs: [fig(80, 25, leg(45, -15), arm(55, 125), leg(-10, -35), arm(50, 120))], props: [{ kind: 'bag', x: 170 }] },
    { figs: [fig(128, 45, leg(70, 5), arm(95, 150), leg(-40, -62, 20), arm(90, 145), { head: -15 })], props: [{ kind: 'bag', x: 170 }, { kind: 'arrow', from: [80, GROUND + 9], to: [150, GROUND + 9] }] },
  ],
  rg_wall_scrum: [
    { figs: [stand(120)], props: [{ kind: 'wall', x: 190 }] },
    { figs: [fig(105, 82, leg(35, -38, 25), arm(-70, -80), leg(10, -50, 30), arm(-75, -85), { head: -10 })], props: [{ kind: 'wall', x: 156 }] },
  ],
  rg_neck_iso: [
    { figs: [fig(110, 0, leg(3, 3), arm(95, 205), leg(-3, -3), arm(-6, 0))], props: [{ kind: 'arrow', from: [148, 46], to: [136, 46] }] },
    { figs: [fig(120, 0, leg(3, 3), arm(-95, -205), leg(-3, -3), arm(6, 0))], props: [{ kind: 'arrow', from: [82, 46], to: [94, 46] }] },
  ],
  rg_bound: [
    { figs: [fig(70, 15, leg(-28, -40, 25), arm(-45, 20), leg(88, 10), arm(60, 145))] },
    { figs: [fig(150, 12, leg(72, 20), arm(60, 145), leg(-40, -85, 20), arm(-45, 20), { air: 18 })], props: [{ kind: 'arrow', from: [70, 70], to: [150, 70], curve: 18 }] },
  ],
  rg_lateral_bound: [
    { figs: [fig(70, 0, leg(4, -6), arm(40, 50), leg(-35, -10), arm(-40, -50), { front: true })], props: [{ kind: 'text', x: 120, text: 'front view' }] },
    { figs: [fig(160, 0, leg(35, 10), arm(40, 50), leg(-4, 6), arm(-40, -50), { front: true })], props: [{ kind: 'arrow', from: [80, 50], to: [155, 50], curve: 22 }] },
  ],
  rg_defensive_shuffle: [
    { figs: [fig(80, 0, leg(35, -8), arm(35, 120), leg(-35, 8), arm(-35, -120), { front: true })], props: [{ kind: 'cone', x: 30 }, { kind: 'cone', x: 210 }, { kind: 'text', x: 120, text: 'front view' }] },
    { figs: [fig(160, 0, leg(35, -8), arm(35, 120), leg(-35, 8), arm(-35, -120), { front: true })], props: [{ kind: 'cone', x: 30 }, { kind: 'cone', x: 210 }, { kind: 'arrow', from: [90, GROUND + 9], to: [150, GROUND + 9] }] },
  ],
  rg_ruck_cleanout: [
    { figs: [fig(85, 68, leg(62, -15), arm(30, 70), leg(15, -40), arm(25, 65))], props: [{ kind: 'bag', x: 140, lying: true }] },
    { figs: [fig(140, 55, leg(55, 10), arm(80, 95), leg(-40, -58, 20), arm(75, 92))], props: [{ kind: 'bag', x: 175, lying: true }, { kind: 'arrow', from: [90, GROUND + 9], to: [170, GROUND + 9] }] },
  ],
};

const out = new URL('../public/rugby/', import.meta.url);
for (const [id, frames] of Object.entries(ART)) {
  const dir = new URL(`${id}/`, out);
  mkdirSync(dir, { recursive: true });
  frames.forEach((f, i) => writeFileSync(new URL(`${i}.svg`, dir), render(f)));
}
console.log(`Wrote ${Object.keys(ART).length} rugby illustrations`);
