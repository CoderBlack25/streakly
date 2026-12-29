import { addDays, parseISO } from 'date-fns'
import {
  addCalendarDays,
  toCalendarDay,
  type CalendarDay,
} from './calendarDay.ts'
import type { WeeklyGoal } from './habit.ts'

// The rules behind this file are in docs/streak-rules.md.

/**
 * - safe: the streak won't end today. For a daily habit, that means today is done.
 * - atRisk: the streak is still alive, but ends unless today is done.
 * - none: there is no current streak.
 */
export type StreakStatus = 'safe' | 'atRisk' | 'none'

/** The result for one habit, whether its goal is daily or weekly. */
export interface Streaks {
  /** What current, longest and positions count. */
  unit: 'day' | 'week'
  current: number
  longest: number
  status: StreakStatus
  /** A weekly streak can be safe without this, so check it separately. */
  isDoneToday: boolean
  /** Progress towards a weekly goal. Daily habits don't have it. */
  thisWeek?: { done: number; goal: WeeklyGoal }
  /**
   * Each done day and its place in its own run: 1 for the first day, and so on.
   * For a weekly goal it is the place of the day's week, or 0 if that week
   * missed the goal.
   */
  positions: ReadonlyMap<CalendarDay, number>
}

/** 0 is an empty day. 1 to 4 get stronger as a run gets longer. */
export type ShadeLevel = 0 | 1 | 2 | 3 | 4

/**
 * Works out both streaks from a habit's completed days, in any order.
 *
 * Everything comes from one idea: a day's position in its run. For done days
 * 20, 21, 22 and 27 the positions are 1, 2, 3 and 1. Then:
 *
 * - the longest streak is the largest position, and
 * - the current streak is the position of the day it ends on.
 */
export function calculateStreaks(
  completedDays: Iterable<CalendarDay>,
  today: CalendarDay,
): Streaks {
  const positions = findPositions(completedDays, today)
  const unit = 'day'

  let longest = 0
  for (const position of positions.values()) {
    longest = Math.max(longest, position)
  }

  const endingToday = positions.get(today)
  if (endingToday !== undefined) {
    return {
      unit,
      current: endingToday,
      longest,
      status: 'safe',
      isDoneToday: true,
      positions,
    }
  }

  const endingYesterday = positions.get(addCalendarDays(today, -1))
  if (endingYesterday !== undefined) {
    return {
      unit,
      current: endingYesterday,
      longest,
      status: 'atRisk',
      isDoneToday: false,
      positions,
    }
  }

  return {
    unit,
    current: 0,
    longest,
    status: 'none',
    isDoneToday: false,
    positions,
  }
}

function findPositions(
  completedDays: Iterable<CalendarDay>,
  today: CalendarDay,
): Map<CalendarDay, number> {
  // The Set drops repeated days, which would otherwise look like a break.
  const sortedDays = [...new Set(completedDays)]
    .filter((day) => day <= today)
    .sort()

  const positions = new Map<CalendarDay, number>()
  let position = 0
  // The only day that would continue the run we are currently counting, both as
  // a date to count on from and as text to compare with.
  let nextDate: Date | undefined
  let nextInRun: CalendarDay | undefined

  for (const day of sortedDays) {
    // undefined when this day starts a new run.
    const knownDate = day === nextInRun ? nextDate : undefined
    position = knownDate ? position + 1 : 1
    positions.set(day, position)

    // addCalendarDays(day, 1) would do the same as these lines, but it reads the
    // text as a date every time, which is the slowest part. While a run
    // continues we already have that date, so only its first day is read.
    nextDate = addDays(knownDate ?? parseISO(day), 1)
    nextInRun = toCalendarDay(nextDate)
  }

  return positions
}

/** Turns a position in a run into a heatmap shade. Use 0 for a day not done. */
export function shadeLevel(position: number): ShadeLevel {
  if (position >= 7) return 4
  if (position >= 4) return 3
  if (position >= 2) return 2
  if (position >= 1) return 1
  return 0
}

/**
 * The shade of one day. A done day always gets at least the lightest one, even
 * at position 0, which means its week missed a weekly goal.
 */
export function dayShade(
  positions: Streaks['positions'],
  day: CalendarDay,
): ShadeLevel {
  const position = positions.get(day)
  return position === undefined ? 0 : shadeLevel(Math.max(position, 1))
}
