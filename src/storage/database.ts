import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { CalendarDay } from '../domain/calendarDay.ts'
import type { Completion, Habit } from '../domain/habit.ts'

// The app's name before it was called Streakly. Never change this: browsers find
// saved habits by it, so with a new name everyone's history would seem to vanish.
export const DATABASE_NAME = 'habit-tracker'
const DATABASE_VERSION = 1

/** Tells TypeScript what each store holds and what its keys look like. */
interface HabitTrackerSchema extends DBSchema {
  habits: { key: string; value: Habit }
  completions: { key: [string, CalendarDay]; value: Completion }
}

export type HabitDatabase = IDBPDatabase<HabitTrackerSchema>

// "async" matters here even though nothing is awaited. When a browser blocks
// storage, openDB() can throw at once instead of returning a failed promise. In
// an async function both become a failed promise, so callers handle one case.
export async function openHabitDatabase(): Promise<HabitDatabase> {
  return openDB<HabitTrackerSchema>(DATABASE_NAME, DATABASE_VERSION, {
    /*
     * Runs only when the saved database is older than DATABASE_VERSION. A new
     * user starts at version 0.
     *
     * To change the database later, raise DATABASE_VERSION and add another
     * "if (oldVersion < 2)" block below this one. Never edit a block that has
     * been released: people who already ran it won't run it again.
     */
    upgrade(database, oldVersion) {
      if (oldVersion < 1) {
        database.createObjectStore('habits', { keyPath: 'id' })
        // The key is the habit and the day together, and keys are unique, so
        // one habit can't have two completions on the same day.
        database.createObjectStore('completions', {
          keyPath: ['habitId', 'date'],
        })
      }
    },
    // Another tab is waiting to upgrade the database, and it can't until every
    // older connection is closed.
    blocking(_currentVersion, _blockedVersion, event) {
      const connection = event.target as IDBDatabase
      connection.close()
    },
  })
}
