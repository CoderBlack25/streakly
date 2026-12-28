import { expect, test } from 'vitest'
import type { Habit } from '../domain/habit.ts'
import { habitsReducer, type HabitsState } from './habitsReducer.ts'

function createHabit(id: string, details: Partial<Habit> = {}): Habit {
  return { id, name: id, createdOn: '2026-12-01', archived: false, ...details }
}

function loaded(): HabitsState & { status: 'ready' } {
  const state = habitsReducer(
    { status: 'loading' },
    {
      type: 'loaded',
      data: {
        habits: [createHabit('reading'), createHabit('writing')],
        completions: [{ habitId: 'reading', date: '2026-12-27' }],
      },
    },
  )
  if (state.status !== 'ready') throw new Error('Expected a ready state')
  return state
}

test('lists the oldest habit first, then by name', () => {
  // IndexedDB returns habits in the order of their random ids.
  const state = habitsReducer(
    { status: 'loading' },
    {
      type: 'loaded',
      data: {
        habits: [
          createHabit('1', { name: 'Walk', createdOn: '2026-12-05' }),
          createHabit('2', { name: 'Read', createdOn: '2026-12-05' }),
          createHabit('3', { name: 'Yoga', createdOn: '2026-11-30' }),
        ],
        completions: [],
      },
    },
  )

  expect(state).toMatchObject({
    habits: [{ name: 'Yoga' }, { name: 'Read' }, { name: 'Walk' }],
  })
})

test('changing one habit leaves the days of the others untouched', () => {
  // React can then skip the rows that didn't change.
  const before = habitsReducer(loaded(), {
    type: 'dayChanged',
    completion: { habitId: 'writing', date: '2026-12-28' },
    done: true,
  })
  const after = habitsReducer(before, {
    type: 'dayChanged',
    completion: { habitId: 'reading', date: '2026-12-28' },
    done: true,
  })
  if (before.status !== 'ready' || after.status !== 'ready') {
    throw new Error('Expected a ready state')
  }

  expect(after.completedDays.get('writing')).toBe(
    before.completedDays.get('writing'),
  )
  expect(after.completedDays.get('reading')).not.toBe(
    before.completedDays.get('reading'),
  )
})

test('never changes the previous state', () => {
  const before = loaded()

  habitsReducer(before, {
    type: 'dayChanged',
    completion: { habitId: 'reading', date: '2026-12-27' },
    done: false,
  })

  expect(before.completedDays.get('reading')).toEqual(new Set(['2026-12-27']))
})
