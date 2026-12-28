import type { Completion, Habit } from '../domain/habit.ts'
import { openHabitDatabase, type HabitDatabase } from './database.ts'
import {
  hasErrorName,
  StorageError,
  type StorageErrorReason,
} from './storageError.ts'

export interface HabitData {
  habits: Habit[]
  completions: Completion[]
}

/**
 * Everything the app can do with saved data.
 *
 * A save resolves only once the data is really stored. When anything goes
 * wrong, the promise rejects with a StorageError.
 */
export interface HabitStore {
  load(): Promise<HabitData>
  /** Adds the habit, or replaces the one with the same id. */
  saveHabit(habit: Habit): Promise<void>
  addCompletion(completion: Completion): Promise<void>
  removeCompletion(completion: Completion): Promise<void>
}

export function createHabitStore(): HabitStore {
  // Opened on first use, then shared. Keeping the promise, and not the finished
  // connection, means calls made while it is still opening share it too.
  let connection: Promise<HabitDatabase> | undefined

  async function connect(): Promise<HabitDatabase> {
    connection ??= openHabitDatabase()
    const attempt = connection
    try {
      return await attempt
    } catch (error) {
      forget(attempt)
      const reason = hasErrorName(error, 'VersionError')
        ? 'outdated'
        : 'unavailable'
      throw new StorageError(reason, error)
    }
  }

  /** Makes the next call open a new connection, unless one already has. */
  function forget(attempt: Promise<HabitDatabase> | undefined) {
    if (connection === attempt) {
      connection = undefined
    }
  }

  async function run<Result>(
    action: (database: HabitDatabase) => Promise<Result>,
    failureReason: StorageErrorReason,
  ): Promise<Result> {
    try {
      const database = await connect()
      const used = connection
      try {
        return await action(database)
      } catch (error) {
        // InvalidStateError here means the connection was closed, which a
        // browser may do to a background tab. Nothing was written, so it is
        // safe to reconnect and try once more.
        if (!hasErrorName(error, 'InvalidStateError')) throw error
        forget(used)
        return await action(await connect())
      }
    } catch (error) {
      if (error instanceof StorageError) throw error
      const reason = hasErrorName(error, 'QuotaExceededError')
        ? 'full'
        : failureReason
      throw new StorageError(reason, error)
    }
  }

  // idb's put() and delete() wait for the whole transaction, not only for the
  // write. That matters because a transaction can still be undone after its
  // write has succeeded.
  return {
    load: () =>
      run(async (database) => {
        // One transaction for both stores, so they are read at the same moment.
        const transaction = database.transaction(['habits', 'completions'])
        const [habits, completions] = await Promise.all([
          transaction.objectStore('habits').getAll(),
          transaction.objectStore('completions').getAll(),
          transaction.done,
        ])
        return { habits, completions }
      }, 'loadFailed'),

    saveHabit: (habit) =>
      run(async (database) => {
        await database.put('habits', habit)
      }, 'saveFailed'),

    addCompletion: (completion) =>
      run(async (database) => {
        await database.put('completions', completion)
      }, 'saveFailed'),

    removeCompletion: ({ habitId, date }) =>
      run(async (database) => {
        await database.delete('completions', [habitId, date])
      }, 'saveFailed'),
  }
}
