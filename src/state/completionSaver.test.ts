import { expect, test, vi } from 'vitest'
import type { Completion } from '../domain/habit.ts'
import { createCompletionSaver } from './completionSaver.ts'

const today: Completion = { habitId: 'reading', date: '2026-12-28' }
const yesterday: Completion = { habitId: 'reading', date: '2026-12-27' }
const failure = new Error('Simulated failure')

/** A store that only remembers which saves were asked for, and in what order. */
function createSetup() {
  const calls: string[] = []
  const addCompletion = vi.fn(async ({ date }: Completion) => {
    calls.push(`add ${date}`)
  })
  const removeCompletion = vi.fn(async ({ date }: Completion) => {
    calls.push(`remove ${date}`)
  })
  const onRollback = vi.fn()
  const save = createCompletionSaver(
    { addCompletion, removeCompletion },
    onRollback,
  )
  return { calls, addCompletion, removeCompletion, onRollback, save }
}

test('saves changes one at a time, in the order they were made', async () => {
  const { calls, onRollback, save } = createSetup()

  save(today, true)
  save(today, false)
  await save(yesterday, true)

  expect(calls).toEqual([
    'add 2026-12-28',
    'remove 2026-12-28',
    'add 2026-12-27',
  ])
  expect(onRollback).not.toHaveBeenCalled()
})

test('rolls back to not done when marking fails', async () => {
  const { addCompletion, onRollback, save } = createSetup()
  addCompletion.mockRejectedValueOnce(failure)

  await save(today, true)

  expect(onRollback).toHaveBeenCalledExactlyOnceWith(today, false, failure)
})

test('rolls back to done when unmarking fails', async () => {
  const { removeCompletion, onRollback, save } = createSetup()
  removeCompletion.mockRejectedValueOnce(failure)

  await save(today, false)

  expect(onRollback).toHaveBeenCalledExactlyOnceWith(today, true, failure)
})

test('keeps saving other days after a failure', async () => {
  const { calls, addCompletion, save } = createSetup()
  addCompletion.mockRejectedValueOnce(failure)

  save(today, true)
  await save(yesterday, true)

  expect(calls).toEqual(['add 2026-12-27'])
})

test('ignores a failure that a later change already made up for', async () => {
  // Marked (fails), then unmarked. The screen and the saved data both say "not
  // done", so there is nothing to undo.
  const { addCompletion, onRollback, save } = createSetup()
  addCompletion.mockRejectedValueOnce(failure)

  save(today, true)
  await save(today, false)

  expect(onRollback).not.toHaveBeenCalled()
})

test('rolls back to the last value that was really saved', async () => {
  // Marked (saved), then unmarked (fails): the saved data still says "done".
  const { removeCompletion, onRollback, save } = createSetup()
  removeCompletion.mockRejectedValueOnce(failure)

  save(today, true)
  await save(today, false)

  expect(onRollback).toHaveBeenCalledExactlyOnceWith(today, true, failure)
})
