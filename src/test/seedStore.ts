import type { CalendarDay } from '../domain/calendarDay.ts'
import type { Habit } from '../domain/habit.ts'
import { createHabitStore, type HabitStore } from '../storage/habitStore.ts'

/** Saves habits, each with the days it was done, and returns the store. */
export async function seedStore(
  habits: (Partial<Habit> & { name: string; done?: CalendarDay[] })[],
): Promise<HabitStore> {
  const store = createHabitStore()
  for (const { done = [], ...details } of habits) {
    const habit: Habit = {
      id: details.name,
      createdOn: '2026-12-01',
      archived: false,
      ...details,
    }
    await store.saveHabit(habit)
    for (const date of done) {
      await store.addCompletion({ habitId: habit.id, date })
    }
  }
  return store
}
