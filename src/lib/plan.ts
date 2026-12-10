import type { PlanDay, WorkoutPlan } from '../types';
import { weekdayIndex } from './utils';

export function todaysDay(plan: WorkoutPlan | null, d: Date = new Date()): PlanDay | null {
  return plan?.days.find((x) => x.weekday === weekdayIndex(d)) ?? null;
}

/** The next scheduled day strictly after today (wrapping to next week). */
export function upcomingDay(plan: WorkoutPlan | null, d: Date = new Date()): { day: PlanDay; inDays: number } | null {
  if (!plan?.days.length) return null;
  const today = weekdayIndex(d);
  for (let i = 1; i <= 7; i++) {
    const wd = (today + i) % 7;
    const day = plan.days.find((x) => x.weekday === wd);
    if (day) return { day, inDays: i };
  }
  return null;
}
