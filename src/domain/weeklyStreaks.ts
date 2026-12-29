import { differenceInCalendarDays, parseISO, startOfWeek } from 'date-fns'
import {
  addCalendarDays,
  toCalendarDay,
  type CalendarDay,
} from './calendarDay.ts'
import type { WeeklyGoal } from './habit.ts'
import type { WeekStart } from './heatmapGrid.ts'
import type { Streaks } from './streaks.ts'

// The rules behind this file are under "Weekly goals" in docs/streak-rules.md.

const DAYS_IN_WEEK = 7

/**
 * Works out both streaks for a habit with a goal such as 3 days a week.
 *
 * It is the same idea as calculateStreaks(), with weeks in place of days. A
 * week is named by its first day, so "the week before" is simply that day minus
 * seven.
 */
export function calculateWeeklyStreaks(
  completedDays: Iterable<CalendarDay>,
  today: CalendarDay,
  goal: WeeklyGoal,
  weekStart: WeekStart,
): Streaks {
  const daysByWeek = groupByWeek(completedDays, today, weekStart)
  const places = findPlaces(daysByWeek, goal)

  const thisWeek = findFirstDay(today, weekStart)
  const daysThisWeek = daysByWeek.get(thisWeek) ?? []
  const done = daysThisWeek.length
  const isDoneToday = daysThisWeek.includes(today)

  // From today to the end of the week, leaving out today if it is already done.
  // On the first day of a week that is 7 days, or 6 once today is done.
  const daysUntilNextWeek =
    DAYS_IN_WEEK - differenceInCalendarDays(parseISO(today), parseISO(thisWeek))
  const daysLeft = isDoneToday ? daysUntilNextWeek - 1 : daysUntilNextWeek

  const isMet = done >= goal
  const canStillMeet = done + daysLeft >= goal
  const needsEveryDayLeft = done + daysLeft === goal

  const lastPlace = places.get(addCalendarDays(thisWeek, -DAYS_IN_WEEK)) ?? 0
  // Until this week meets the goal it adds nothing, but it doesn't end the
  // streak either, unless the goal is now out of reach.
  const current = isMet ? lastPlace + 1 : canStillMeet ? lastPlace : 0

  let status: Streaks['status'] = 'safe'
  if (current === 0) {
    status = 'none'
  } else if (!isMet && !isDoneToday && needsEveryDayLeft) {
    status = 'atRisk'
  }

  const positions = new Map<CalendarDay, number>()
  for (const [week, days] of daysByWeek) {
    // While this week can still meet the goal, show it as the next in the run.
    const position =
      week === thisWeek && canStillMeet ? lastPlace + 1 : (places.get(week) ?? 0)
    for (const day of days) positions.set(day, position)
  }

  return {
    unit: 'week',
    current,
    longest: Math.max(0, ...places.values()),
    status,
    isDoneToday,
    thisWeek: { done, goal },
    positions,
  }
}

/** Collects the done days of each week, with weeks and days oldest first. */
function groupByWeek(
  completedDays: Iterable<CalendarDay>,
  today: CalendarDay,
  weekStart: WeekStart,
): Map<CalendarDay, CalendarDay[]> {
  // The Set drops repeated days, which would otherwise count twice.
  const sortedDays = [...new Set(completedDays)]
    .filter((day) => day <= today)
    .sort()

  const daysByWeek = new Map<CalendarDay, CalendarDay[]>()
  let daysOfWeek: CalendarDay[] = []
  let nextWeek: CalendarDay | undefined

  for (const day of sortedDays) {
    // Finding a week's first day is the slowest part. The days are in order, so
    // it is only needed when one falls beyond the week we are filling.
    if (nextWeek === undefined || day >= nextWeek) {
      const week = findFirstDay(day, weekStart)
      nextWeek = addCalendarDays(week, DAYS_IN_WEEK)
      daysOfWeek = []
      daysByWeek.set(week, daysOfWeek)
    }
    daysOfWeek.push(day)
  }
  return daysByWeek
}

/**
 * Gives each week that met the goal its place in its run: 1 for the first week,
 * 2 for the next, and so on. Weeks that missed the goal are left out, so the
 * week after one starts again at 1.
 */
function findPlaces(
  daysByWeek: ReadonlyMap<CalendarDay, readonly CalendarDay[]>,
  goal: WeeklyGoal,
): Map<CalendarDay, number> {
  const places = new Map<CalendarDay, number>()
  for (const [week, days] of daysByWeek) {
    if (days.length < goal) continue
    const weekBefore = addCalendarDays(week, -DAYS_IN_WEEK)
    places.set(week, (places.get(weekBefore) ?? 0) + 1)
  }
  return places
}

/** The first day of the week that a day is in. */
function findFirstDay(day: CalendarDay, weekStart: WeekStart): CalendarDay {
  return toCalendarDay(
    // date-fns counts weekdays from Sunday, which is 0.
    startOfWeek(parseISO(day), { weekStartsOn: weekStart === 'monday' ? 1 : 0 }),
  )
}
