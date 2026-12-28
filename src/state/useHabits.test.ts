import { beforeEach, expect, test, vi } from 'vitest'
import type { Completion, Habit } from '../domain/habit.ts'
import type { HabitStore } from '../storage/habitStore.ts'
import { useHabits } from './useHabits.ts'

const failure = new Error('Simulated failure')

function createHabit(id: string, details: Partial<Habit> = {}): Habit {
  return { id, name: id, createdOn: '2026-12-01', archived: false, ...details }
}

const reading = createHabit('reading', { name: 'Read' })
const writing = createHabit('writing', { name: 'Write' })

/** Storage that always works, unless a test makes one of its calls fail. */
function createStorage(
  habits: Habit[] = [reading, writing],
  completions: Completion[] = [{ habitId: 'reading', date: '2026-12-27' }],
) {
  return {
    load: vi.fn<HabitStore['load']>(async () => ({ habits, completions })),
    saveHabit: vi.fn<HabitStore['saveHabit']>(async () => {}),
    addCompletion: vi.fn<HabitStore['addCompletion']>(async () => {}),
    removeCompletion: vi.fn<HabitStore['removeCompletion']>(async () => {}),
  }
}

// The store can be used without rendering anything: getState() reads what is in
// it right now.
const { actions } = useHabits.getState()
const currentState = () => useHabits.getState().state

function readyState() {
  const state = currentState()
  if (state.status !== 'ready') throw new Error('Expected a ready state')
  return state
}

let storage: ReturnType<typeof createStorage>

// There is one store for the whole app, so each test starts it again.
beforeEach(async () => {
  storage = createStorage()
  await actions.start(storage)
})

test('is loading until the habits arrive', async () => {
  const loading = actions.start(createStorage())

  expect(currentState()).toEqual({ status: 'loading' })
  await loading
  expect(readyState().habits).toEqual([reading, writing])
  expect(readyState().completedDays).toEqual(
    new Map([['reading', new Set(['2026-12-27'])]]),
  )
})

test('says why loading failed, and can try again', async () => {
  storage.load.mockRejectedValueOnce(failure)
  await actions.start(storage)
  expect(currentState()).toEqual({
    status: 'loadFailed',
    message: 'Simulated failure',
  })

  actions.retryLoading()

  expect(currentState()).toEqual({ status: 'loading' })
  await vi.waitFor(() => expect(readyState().habits).toHaveLength(2))
})

test('lists the oldest habit first, then by name', async () => {
  // IndexedDB returns habits in the order of their random ids.
  await actions.start(
    createStorage([
      createHabit('1', { name: 'Walk', createdOn: '2026-12-05' }),
      createHabit('2', { name: 'Read', createdOn: '2026-12-05' }),
      createHabit('3', { name: 'Yoga', createdOn: '2026-11-30' }),
    ]),
  )

  expect(readyState().habits.map(({ name }) => name)).toEqual([
    'Yoga',
    'Read',
    'Walk',
  ])
})

test('changing one habit leaves the days of the others untouched', () => {
  // React can then skip the rows that didn't change.
  actions.toggleDay('writing', '2026-12-28', false)
  const before = readyState().completedDays

  actions.toggleDay('reading', '2026-12-28', false)

  const after = readyState().completedDays
  expect(after.get('writing')).toBe(before.get('writing'))
  expect(after.get('reading')).not.toBe(before.get('reading'))
})

test('never changes the previous state', () => {
  const before = readyState()

  actions.toggleDay('reading', '2026-12-27', true)

  expect(before.completedDays.get('reading')).toEqual(new Set(['2026-12-27']))
  expect(readyState().completedDays.get('reading')).toEqual(new Set())
})

test('undoes a day that could not be saved and says why, in one change', async () => {
  storage.addCompletion.mockRejectedValueOnce(failure)
  const changes = vi.fn()
  const stopListening = useHabits.subscribe(changes)

  actions.toggleDay('reading', '2026-12-28', false)
  // Shown as done at once, before the save has had a chance to finish.
  expect(readyState().completedDays.get('reading')).toContain('2026-12-28')

  await vi.waitFor(() =>
    expect(readyState().error).toBe('Read: Simulated failure'),
  )
  stopListening()
  expect(readyState().completedDays.get('reading')).toEqual(
    new Set(['2026-12-27']),
  )
  // Once for the toggle and once for the rollback.
  expect(changes).toHaveBeenCalledTimes(2)
})

test('shows a new name only once it is saved', async () => {
  const saving = actions.saveHabit({ ...reading, name: 'Read a book' })

  expect(readyState().habits).toContainEqual(reading)
  await saving
  expect(readyState().habits).toEqual([
    { ...reading, name: 'Read a book' },
    writing,
  ])
})

test('leaves the habits alone when a name cannot be saved', async () => {
  storage.saveHabit.mockRejectedValueOnce(failure)
  const before = readyState()

  // The form that asked for the save shows this error itself.
  await expect(
    actions.saveHabit({ ...reading, name: 'Read a book' }),
  ).rejects.toBe(failure)

  expect(currentState()).toBe(before)
})

test('says why archiving failed, until the next change works', async () => {
  storage.saveHabit.mockRejectedValueOnce(failure)

  expect(await actions.setArchived(reading, true)).toBe(false)
  expect(readyState().error).toBe('Read: Simulated failure')
  expect(readyState().habits).toContainEqual(reading)

  expect(await actions.setArchived(reading, true)).toBe(true)
  expect(readyState().error).toBeNull()
  expect(readyState().habits).toContainEqual({ ...reading, archived: true })
})
