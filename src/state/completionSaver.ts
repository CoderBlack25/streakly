import type { Completion } from '../domain/habit.ts'
import type { HabitStore } from '../storage/habitStore.ts'

/**
 * Saves toggles in the background, after the screen has already changed.
 *
 * The difficulty is a day that is toggled again before its first save has
 * finished. Undoing every failure straight away could overwrite the user's
 * newer choice. So:
 *
 * 1. Saves run one at a time, in the order they were made.
 * 2. For each day we remember what is really saved.
 * 3. Only the last save waiting for a day compares that with the screen, and
 *    asks for a rollback if the two differ.
 */
export function createCompletionSaver(
  store: Pick<HabitStore, 'addCompletion' | 'removeCompletion'>,
  onRollback: (
    completion: Completion,
    savedAsDone: boolean,
    error: unknown,
  ) => void,
) {
  let queue = Promise.resolve()
  const waitingDays = new Map<
    string,
    { saveCount: number; savedAsDone: boolean }
  >()

  /**
   * "done" is the new value, so it must be the opposite of the one before.
   * The promise resolves when this save has finished, whether or not it worked.
   */
  return function save(completion: Completion, done: boolean): Promise<void> {
    const key = `${completion.date} ${completion.habitId}`
    // With nothing waiting, the screen matched the saved data until this
    // toggle, so the saved value must be the opposite of the new one.
    const day = waitingDays.get(key) ?? { saveCount: 0, savedAsDone: !done }
    day.saveCount += 1
    waitingDays.set(key, day)

    queue = queue.then(async () => {
      let failure: unknown
      try {
        await (done
          ? store.addCompletion(completion)
          : store.removeCompletion(completion))
        day.savedAsDone = done
      } catch (error) {
        failure = error
      }

      day.saveCount -= 1
      if (day.saveCount > 0) return

      waitingDays.delete(key)
      if (day.savedAsDone !== done) {
        onRollback(completion, day.savedAsDone, failure)
      }
    })
    return queue
  }
}
