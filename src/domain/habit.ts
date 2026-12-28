import type { CalendarDay } from './calendarDay.ts'

export interface Habit {
  id: string
  name: string
  createdOn: CalendarDay
  /** Archiving hides a habit but keeps its history. */
  archived: boolean
}

/** A completion existing means "done". There is no record for "not done". */
export interface Completion {
  habitId: string
  date: CalendarDay
}
