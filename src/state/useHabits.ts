import { create } from 'zustand'
import type { CalendarDay } from '../domain/calendarDay.ts'
import type { Completion, Habit } from '../domain/habit.ts'
import type { HabitStore } from '../storage/habitStore.ts'
import { createCompletionSaver } from './completionSaver.ts'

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

export interface HabitsActions {
  /** Chooses where habits are saved and loads them. Call it before the others. */
  start(storage: HabitStore): Promise<void>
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

interface HabitsStore {
  state: HabitsState
  /** Never replaced, so passing it to a memoized row won't re-render it. */
  actions: HabitsActions
}

/**
 * The habits, shared by the whole app. The store lives outside React, so no
 * provider component is needed.
 *
 * Components pick the part they need, and re-render only when it changes:
 *
 *   const state = useHabits((store) => store.state)
 *
 * State is never changed in place, because Zustand and React both decide what
 * to update by checking whether they were given a new object. For the same
 * reason, anything that didn't change is reused as it is.
 */
export const useHabits = create<HabitsStore>()((set) => {
  // Both are set by start().
  let storage: HabitStore
  let saveCompletion: ReturnType<typeof createCompletionSaver>

  /** Changes loaded habits. Does nothing if there are none to change. */
  function update(getChanges: (state: ReadyState) => Partial<ReadyState>) {
    set((store) =>
      store.state.status === 'ready'
        ? { state: { ...store.state, ...getChanges(store.state) } }
        : store,
    )
  }

  async function load() {
    set({ state: { status: 'loading' } })
    try {
      const { habits, completions } = await storage.load()
      set({
        state: {
          status: 'ready',
          habits: sortHabits(habits),
          completedDays: groupByHabit(completions),
          error: null,
        },
      })
    } catch (error) {
      set({ state: { status: 'loadFailed', message: toMessage(error) } })
    }
  }

  async function saveHabit(habit: Habit) {
    await storage.saveHabit(habit)
    update(({ habits }) => ({
      habits: sortHabits([...habits.filter(({ id }) => id !== habit.id), habit]),
      error: null,
    }))
  }

  return {
    state: { status: 'loading' },
    actions: {
      start(newStorage) {
        storage = newStorage
        saveCompletion = createCompletionSaver(
          storage,
          (completion, savedAsDone, error) => {
            // One update, so the day and the message change together.
            update((state) => ({
              completedDays: withDay(state, completion, savedAsDone),
              error: describeFailure(state, completion.habitId, error),
            }))
          },
        )
        return load()
      },
      retryLoading() {
        void load()
      },
      saveHabit,
      async setArchived(habit, archived) {
        try {
          await saveHabit({ ...habit, archived })
          return true
        } catch (error) {
          update((state) => ({
            error: describeFailure(state, habit.id, error),
          }))
          return false
        }
      },
      toggleDay(habitId, date, wasDone) {
        const completion = { habitId, date }
        update((state) => ({
          completedDays: withDay(state, completion, !wasDone),
          error: null,
        }))
        void saveCompletion(completion, !wasDone)
      },
    },
  }
})

/** Copies the completed days with one of them marked or unmarked. */
function withDay(
  { completedDays }: ReadyState,
  { habitId, date }: Completion,
  done: boolean,
): ReadyState['completedDays'] {
  const days = new Set(completedDays.get(habitId))
  if (done) {
    days.add(date)
  } else {
    days.delete(date)
  }
  // A new Map, but every other habit keeps the same Set as before.
  return new Map(completedDays).set(habitId, days)
}

function describeFailure(
  { habits }: ReadyState,
  habitId: string,
  error: unknown,
): string {
  const habit = habits.find(({ id }) => id === habitId)
  return habit ? `${habit.name}: ${toMessage(error)}` : toMessage(error)
}

function toMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong.'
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
