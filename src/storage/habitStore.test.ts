import { deleteDB, openDB } from 'idb'
import { describe, expect, test, vi } from 'vitest'
import type { Completion, Habit } from '../domain/habit.ts'
import { DATABASE_NAME } from './database.ts'
import { createHabitStore } from './habitStore.ts'

const reading: Habit = {
  id: 'reading',
  name: 'Read before bed',
  createdOn: '2026-12-28',
  archived: false,
}

const readToday: Completion = { habitId: 'reading', date: '2026-12-28' }

// A new store has nothing in memory, so whatever it loads was really saved.
// It stands in for closing the app and opening it again.
const loadAfterReopening = () => createHabitStore().load()

describe('saving and loading', () => {
  test('starts empty', async () => {
    expect(await createHabitStore().load()).toEqual({
      habits: [],
      completions: [],
    })
  })

  test('keeps habits and completions after the app is reopened', async () => {
    const store = createHabitStore()
    await store.saveHabit(reading)
    await store.addCompletion(readToday)

    expect(await loadAfterReopening()).toEqual({
      habits: [reading],
      completions: [readToday],
    })
  })

  test('replaces a habit when it is renamed', async () => {
    const store = createHabitStore()
    await store.saveHabit(reading)
    await store.saveHabit({ ...reading, name: 'Read 20 pages' })

    expect((await loadAfterReopening()).habits).toEqual([
      { ...reading, name: 'Read 20 pages' },
    ])
  })

  test('keeps the history of an archived habit', async () => {
    const store = createHabitStore()
    await store.saveHabit(reading)
    await store.addCompletion(readToday)
    await store.saveHabit({ ...reading, archived: true })

    expect(await loadAfterReopening()).toEqual({
      habits: [{ ...reading, archived: true }],
      completions: [readToday],
    })
  })
})

describe('completions', () => {
  test('stores one record when the same day is marked twice', async () => {
    const store = createHabitStore()
    await store.addCompletion(readToday)
    await store.addCompletion(readToday)

    expect((await loadAfterReopening()).completions).toEqual([readToday])
  })

  test('keeps the same day separate for different habits', async () => {
    const store = createHabitStore()
    await store.addCompletion(readToday)
    await store.addCompletion({ ...readToday, habitId: 'writing' })

    expect((await loadAfterReopening()).completions).toHaveLength(2)
  })

  test('removes only the completion it was given', async () => {
    const readYesterday: Completion = { ...readToday, date: '2026-12-27' }
    const wroteToday: Completion = { ...readToday, habitId: 'writing' }
    const store = createHabitStore()
    await store.addCompletion(readToday)
    await store.addCompletion(readYesterday)
    await store.addCompletion(wroteToday)

    await store.removeCompletion(readToday)

    expect((await loadAfterReopening()).completions).toEqual([
      readYesterday,
      wroteToday,
    ])
  })

  test('removing a day that is not marked does nothing', async () => {
    const store = createHabitStore()
    await store.addCompletion(readToday)
    await store.removeCompletion({ ...readToday, date: '2026-12-01' })

    expect((await loadAfterReopening()).completions).toEqual([readToday])
  })
})

describe('failures', () => {
  /** Makes the next write fail the way a browser reports it. */
  function failNextWrite(errorName: string) {
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementationOnce(() => {
      throw new DOMException('Simulated failure', errorName)
    })
  }

  test('says when the device is out of space', async () => {
    failNextWrite('QuotaExceededError')

    await expect(
      createHabitStore().addCompletion(readToday),
    ).rejects.toMatchObject({ name: 'StorageError', reason: 'full' })
  })

  test('says when a change was not saved, and keeps the original error', async () => {
    failNextWrite('UnknownError')

    await expect(
      createHabitStore().addCompletion(readToday),
    ).rejects.toMatchObject({
      name: 'StorageError',
      reason: 'saveFailed',
      cause: { name: 'UnknownError' },
    })
  })

  test('says when habits could not be loaded', async () => {
    vi.spyOn(IDBObjectStore.prototype, 'getAll').mockImplementationOnce(() => {
      throw new DOMException('Simulated failure', 'UnknownError')
    })

    await expect(createHabitStore().load()).rejects.toMatchObject({
      name: 'StorageError',
      reason: 'loadFailed',
    })
  })

  test('fails when a write is accepted but then undone', async () => {
    // The write itself succeeds, and only afterwards is its transaction
    // cancelled. A full disk can do this. Reporting success here would leave
    // the screen showing a day that was never saved.
    const realPut = IDBObjectStore.prototype.put
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementationOnce(function (
      this: IDBObjectStore,
      value: unknown,
    ) {
      const request = realPut.call(this, value)
      request.addEventListener('success', () => this.transaction.abort())
      return request
    })

    await expect(
      createHabitStore().addCompletion(readToday),
    ).rejects.toMatchObject({ reason: 'saveFailed' })
    expect((await loadAfterReopening()).completions).toEqual([])
  })

  test('works again after a failed save', async () => {
    const store = createHabitStore()
    failNextWrite('UnknownError')
    await expect(store.addCompletion(readToday)).rejects.toThrow()

    await store.addCompletion(readToday)

    expect((await loadAfterReopening()).completions).toEqual([readToday])
  })

  test('says when the browser blocks storage, then recovers if it is allowed', async () => {
    const store = createHabitStore()
    vi.spyOn(indexedDB, 'open').mockImplementationOnce(() => {
      throw new DOMException('Simulated failure', 'SecurityError')
    })

    await expect(store.load()).rejects.toMatchObject({
      name: 'StorageError',
      reason: 'unavailable',
    })
    expect(await store.load()).toEqual({ habits: [], completions: [] })
  })

  test('says when the browser has no IndexedDB at all', async () => {
    vi.stubGlobal('indexedDB', undefined)

    await expect(createHabitStore().load()).rejects.toMatchObject({
      reason: 'unavailable',
    })
  })
})

describe('connection', () => {
  test('reconnects when the browser has closed the database', async () => {
    const open = vi.spyOn(indexedDB, 'open')
    const store = createHabitStore()
    await store.addCompletion(readToday)
    // Browsers can do this to a tab in the background.
    const firstRequest = open.mock.results[0]?.value as IDBOpenDBRequest
    firstRequest.result.close()

    await store.addCompletion({ ...readToday, date: '2026-12-27' })

    expect((await store.load()).completions).toHaveLength(2)
  })

  test('opens the database once, however many saves are made', async () => {
    const open = vi.spyOn(indexedDB, 'open')
    const store = createHabitStore()

    await Promise.all([
      store.saveHabit(reading),
      store.addCompletion(readToday),
      store.load(),
    ])

    expect(open).toHaveBeenCalledTimes(1)
  })

  test('makes way for a newer version of the app, then asks for a reload', async () => {
    const store = createHabitStore()
    await store.addCompletion(readToday)

    // A second tab opens a future release with a newer database. This would
    // wait for ever if our tab kept its connection open.
    const newerTab = await openDB(DATABASE_NAME, 99)

    await expect(store.addCompletion(readToday)).rejects.toMatchObject({
      reason: 'outdated',
    })
    newerTab.close()
    await deleteDB(DATABASE_NAME)
  })
})
