import type { CalendarDay } from '../domain/calendarDay.ts'
import type { Completion, Habit } from '../domain/habit.ts'
import type { HabitData } from '../storage/habitStore.ts'

export interface ReadyState {
  status: 'ready'
  /** Active and archived habits, oldest first. */
  habits: readonly Habit[]
  /** The days each habit was done, by habit id. */
  completedDays: ReadonlyMap<string, ReadonlySet<CalendarDay>>
  /** Why the last change couldn't be saved, or null. */
  error: string | null
}

// A union of shapes, told apart by "status". TypeScript then won't let a
// component read "habits" before checking that they have loaded.
export type HabitsState =
  | { status: 'loading' }
  | { status: 'loadFailed'; message: string }
  | ReadyState

export type HabitsAction =
  | { type: 'loadStarted' }
  | { type: 'loaded'; data: HabitData }
  | { type: 'loadFailed'; message: string }
  | { type: 'habitSaved'; habit: Habit }
  | { type: 'dayChanged'; completion: Completion; done: boolean }
  | { type: 'saveFailed'; habitId: string; message: string }

/**
 * Works out the next state from the current one and an action.
 *
 * It never changes the current state, because React decides what to re-render
 * by checking whether it was given a new object. For the same reason, anything
 * that didn't change is reused as it is.
 */
export function habitsReducer(
  state: HabitsState,
  action: HabitsAction,
): HabitsState {
  switch (action.type) {
    case 'loadStarted':
      return { status: 'loading' }
    case 'loaded':
      return {
        status: 'ready',
        habits: sortHabits(action.data.habits),
        completedDays: groupByHabit(action.data.completions),
        error: null,
      }
    case 'loadFailed':
      return { status: 'loadFailed', message: action.message }
  }

  // Everything below changes loaded habits, so there must be some.
  if (state.status !== 'ready') return state

  switch (action.type) {
    case 'habitSaved': {
      const others = state.habits.filter(({ id }) => id !== action.habit.id)
      return {
        ...state,
        habits: sortHabits([...others, action.habit]),
        error: null,
      }
    }
    case 'dayChanged': {
      const { habitId, date } = action.completion
      const days = new Set(state.completedDays.get(habitId))
      if (action.done) {
        days.add(date)
      } else {
        days.delete(date)
      }
      // A new Map, but every other habit keeps the same Set as before.
      const completedDays = new Map(state.completedDays).set(habitId, days)
      return { ...state, completedDays, error: null }
    }
    case 'saveFailed': {
      const habit = state.habits.find(({ id }) => id === action.habitId)
      const error = habit ? `${habit.name}: ${action.message}` : action.message
      return { ...state, error }
    }
  }
}

/**
 * Oldest first, then by name. IndexedDB returns habits in the order of their
 * random ids, which would look shuffled.
 */
function sortHabits(habits: readonly Habit[]): Habit[] {
  return habits.toSorted(
    (a, b) =>
      a.createdOn.localeCompare(b.createdOn) || a.name.localeCompare(b.name),
  )
}

function groupByHabit(
  completions: readonly Completion[],
): Map<string, Set<CalendarDay>> {
  const daysByHabit = new Map<string, Set<CalendarDay>>()
  for (const { habitId, date } of completions) {
    const days = daysByHabit.get(habitId) ?? new Set<CalendarDay>()
    days.add(date)
    daysByHabit.set(habitId, days)
  }
  return daysByHabit
}
