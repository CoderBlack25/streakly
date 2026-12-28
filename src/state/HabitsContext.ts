import { createContext, useContext } from 'react'
import type { CalendarDay } from '../domain/calendarDay.ts'
import type { Habit } from '../domain/habit.ts'
import type { HabitsState } from './habitsReducer.ts'

export interface HabitsActions {
  retryLoading(): void
  /**
   * Adds a habit, or replaces the one with the same id. The screen changes
   * only once it is saved, and the promise rejects if it can't be.
   */
  saveHabit(habit: Habit): Promise<void>
  /** Like saveHabit, but shows a failure on the page and resolves to false. */
  setArchived(habit: Habit, archived: boolean): Promise<boolean>
  /** Flips a day at once, then undoes it if saving fails. */
  toggleDay(habitId: string, date: CalendarDay, wasDone: boolean): void
}

export interface HabitsContextValue {
  state: HabitsState
  actions: HabitsActions
}

export const HabitsContext = createContext<HabitsContextValue | null>(null)

export function useHabits(): HabitsContextValue {
  const value = useContext(HabitsContext)
  if (!value) {
    throw new Error('useHabits must be used inside <HabitsProvider>')
  }
  return value
}
