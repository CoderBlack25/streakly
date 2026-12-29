import type { Streaks } from './streaks.ts'

// How streaks are put into words. Every page uses these, so the same streak is
// always described in the same way.

type Unit = Streaks['unit']

/** "day" or "days", "week" or "weeks", to go with a number. */
export function unitFor(count: number, unit: Unit): string {
  return count === 1 ? unit : `${unit}s`
}

/** Such as "1 day" or "3 weeks". */
export function countUnits(count: number, unit: Unit): string {
  return `${count} ${unitFor(count, unit)}`
}

/** Progress towards a weekly goal, such as "2 of 3 days this week". */
export function describeWeek({
  done,
  goal,
}: NonNullable<Streaks['thisWeek']>): string {
  return done >= goal
    ? `Goal met: ${countUnits(done, 'day')} this week`
    : `${done} of ${countUnits(goal, 'day')} this week`
}

/** A done day's place in its streak. See positions in the Streaks type. */
export function describePosition(position: number, unit: Unit): string {
  if (position === 0) return 'Goal missed that week'
  return `${unit === 'day' ? 'Day' : 'Week'} ${position} of a streak`
}
