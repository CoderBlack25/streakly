import type { CalendarDay } from './calendarDay.ts'
import type { WeeklyGoal } from './habit.ts'
import type { WeekStart } from './heatmapGrid.ts'
import { calculateStreaks, type Streaks } from './streaks.ts'
import { calculateWeeklyStreaks } from './weeklyStreaks.ts'

/** Works out a habit's streaks with the rules for its goal, daily or weekly. */
export function calculateHabitStreaks(
  daysPerWeek: WeeklyGoal | undefined,
  completedDays: Iterable<CalendarDay>,
  today: CalendarDay,
  weekStart: WeekStart,
): Streaks {
  return daysPerWeek === undefined
    ? calculateStreaks(completedDays, today)
    : calculateWeeklyStreaks(completedDays, today, daysPerWeek, weekStart)
}
