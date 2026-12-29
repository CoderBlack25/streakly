import type { CalendarDay } from './calendarDay.ts'

/** How many days a week a habit is for, when that isn't every day. */
export type WeeklyGoal = 1 | 2 | 3 | 4 | 5 | 6

export interface Habit {
  id: string
  name: string
  createdOn: CalendarDay
  /** Archiving hides a habit but keeps its history. */
  archived: boolean
  /** Missing means every day, as it is for all habits saved by version 1. */
  daysPerWeek?: WeeklyGoal
}

/** A completion existing means "done". There is no record for "not done". */
export interface Completion {
  habitId: string
  date: CalendarDay
}
