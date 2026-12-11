import type { EquipmentId, Req, UserEquipment } from '../types';

export interface EquipmentDef {
  id: EquipmentId;
  name: string;
  category: 'Free Weights' | 'Bodyweight' | 'Resistance' | 'Gym Machines' | 'Other';
  description: string;
  countable?: boolean;
}

export const EQUIPMENT: EquipmentDef[] = [
  { id: 'dumbbells', name: 'Dumbbells', category: 'Free Weights', description: 'Fixed-weight dumbbells. Set the quantity — owning just one still unlocks many single-arm movements.', countable: true },
  { id: 'adjustable_dumbbells', name: 'Adjustable dumbbells', category: 'Free Weights', description: 'Dial or pin-adjust dumbbells.', countable: true },
  { id: 'barbell', name: 'Barbell', category: 'Free Weights', description: 'Olympic or standard barbell.' },
  { id: 'weight_plates', name: 'Weight plates', category: 'Free Weights', description: 'Loose plates — also usable for plate raises and loaded carries.' },
  { id: 'kettlebell', name: 'Kettlebells', category: 'Free Weights', description: 'Any kettlebell.', countable: true },
  { id: 'none', name: 'No equipment', category: 'Bodyweight', description: 'Bodyweight training is always available.' },
  { id: 'pullup_bar', name: 'Pull-up bar', category: 'Bodyweight', description: 'Doorway, wall-mounted or rack bar.' },
  { id: 'dip_bars', name: 'Dip bars', category: 'Bodyweight', description: 'Parallel bars or dip station.' },
  { id: 'pushup_bars', name: 'Push-up bars', category: 'Bodyweight', description: 'Handles that allow a neutral wrist and deeper range.' },
  { id: 'resistance_bands', name: 'Resistance bands', category: 'Resistance', description: 'Loop or flat bands.' },
  { id: 'cable_machine', name: 'Cable machine', category: 'Resistance', description: 'Adjustable pulley station.' },
  { id: 'resistance_tubes', name: 'Resistance tubes', category: 'Resistance', description: 'Tubes with handles and door anchor.' },
  { id: 'bench_press', name: 'Bench press station', category: 'Gym Machines', description: 'Flat bench with rack uprights.' },
  { id: 'lat_pulldown', name: 'Lat pulldown machine', category: 'Gym Machines', description: 'Pulldown / seated row station.' },
  { id: 'leg_press', name: 'Leg press', category: 'Gym Machines', description: 'Plate-loaded or selectorised leg press.' },
  { id: 'smith_machine', name: 'Smith machine', category: 'Gym Machines', description: 'Guided barbell.' },
  { id: 'chest_press_machine', name: 'Chest press machine', category: 'Gym Machines', description: 'Seated chest press.' },
  { id: 'treadmill', name: 'Treadmill', category: 'Gym Machines', description: 'Motorised or curved treadmill.' },
  { id: 'stationary_bike', name: 'Stationary bicycle', category: 'Gym Machines', description: 'Upright, recumbent or air bike.' },
  { id: 'yoga_mat', name: 'Yoga mat', category: 'Other', description: 'For floor work and mobility.' },
  { id: 'jump_rope', name: 'Jump rope', category: 'Other', description: 'Skipping rope for conditioning.' },
  { id: 'gym_bench', name: 'Gym bench', category: 'Other', description: 'Flat or adjustable bench.' },
  { id: 'foam_roller', name: 'Foam roller', category: 'Other', description: 'For warm-ups and recovery.' },
  { id: 'rugby_ball', name: 'Rugby ball', category: 'Other', description: 'For passing, kicking, catching and ball-carry drills.' },
];

export const EQUIPMENT_BY_ID = Object.fromEntries(EQUIPMENT.map((e) => [e.id, e])) as Record<EquipmentId, EquipmentDef>;

/** Which concrete equipment satisfies each abstract requirement token. */
export const REQ_SOURCES: Record<Req, EquipmentId[]> = {
  db: ['dumbbells', 'adjustable_dumbbells'],
  db2: ['dumbbells', 'adjustable_dumbbells'],
  bb: ['barbell', 'smith_machine'],
  kb: ['kettlebell'],
  bench: ['gym_bench', 'bench_press'],
  pullup: ['pullup_bar'],
  dip: ['dip_bars'],
  band: ['resistance_bands', 'resistance_tubes'],
  cable: ['cable_machine'],
  latpd: ['lat_pulldown', 'cable_machine'],
  legpress: ['leg_press'],
  smith: ['smith_machine'],
  chestpress: ['chest_press_machine'],
  treadmill: ['treadmill'],
  bike: ['stationary_bike'],
  rope: ['jump_rope'],
  plate: ['weight_plates', 'dumbbells', 'adjustable_dumbbells', 'kettlebell'],
  pushupbars: ['pushup_bars'],
  roller: ['foam_roller'],
  ball: ['rugby_ball'],
};

export const REQ_LABEL: Record<Req, string> = {
  db: 'Dumbbell (1)',
  db2: 'Pair of dumbbells',
  bb: 'Barbell',
  kb: 'Kettlebell',
  bench: 'Bench',
  pullup: 'Pull-up bar',
  dip: 'Dip bars',
  band: 'Resistance band / tube',
  cable: 'Cable machine',
  latpd: 'Lat pulldown',
  legpress: 'Leg press',
  smith: 'Smith machine',
  chestpress: 'Chest press machine',
  treadmill: 'Treadmill',
  bike: 'Stationary bike',
  rope: 'Jump rope',
  plate: 'Plate or any free weight',
  pushupbars: 'Push-up bars',
  roller: 'Foam roller',
  ball: 'Rugby ball',
};

/** Total count of dumbbells the user owns (adjustables count as pieces too). */
export function dumbbellCount(eq: UserEquipment[]): number {
  return eq
    .filter((e) => e.id === 'dumbbells' || e.id === 'adjustable_dumbbells')
    .reduce((sum, e) => sum + Math.max(0, e.quantity || 0), 0);
}

export function hasReq(req: Req, eq: UserEquipment[]): boolean {
  if (req === 'db2') return dumbbellCount(eq) >= 2;
  if (req === 'db') return dumbbellCount(eq) >= 1;
  const owned = new Set(eq.filter((e) => e.quantity > 0).map((e) => e.id));
  return REQ_SOURCES[req].some((s) => owned.has(s));
}

export function canPerform(requires: Req[], eq: UserEquipment[]): boolean {
  return requires.every((r) => hasReq(r, eq));
}

export const EQUIPMENT_PRESETS: { id: string; label: string; description: string; items: [EquipmentId, number][] }[] = [
  { id: 'bodyweight', label: 'Bodyweight only', description: 'No equipment at all', items: [['none', 1], ['yoga_mat', 1]] },
  { id: 'one_db', label: 'One dumbbell', description: 'A single dumbbell at home', items: [['none', 1], ['dumbbells', 1], ['yoga_mat', 1]] },
  { id: 'home', label: 'Home gym basics', description: 'Dumbbells, bands, bench, pull-up bar', items: [['none', 1], ['dumbbells', 2], ['resistance_bands', 1], ['gym_bench', 1], ['pullup_bar', 1], ['yoga_mat', 1]] },
  {
    id: 'gym',
    label: 'Full commercial gym',
    description: 'Everything a typical gym offers',
    items: EQUIPMENT.map((e) => [e.id, e.countable ? 10 : 1] as [EquipmentId, number]),
  },
];
