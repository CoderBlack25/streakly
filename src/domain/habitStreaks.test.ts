import { expect, test } from 'vitest'
import type { CalendarDay } from './calendarDay.ts'
import { calculateHabitStreaks } from './habitStreaks.ts'
import { calculateStreaks } from './streaks.ts'
import { calculateWeeklyStreaks } from './weeklyStreaks.ts'

const today = '2026-12-31'
const done: CalendarDay[] = ['2026-12-26', '2026-12-27', '2026-12-30']

test('a habit without a weekly goal, such as one saved by version 1, is daily', () => {
  expect(calculateHabitStreaks(undefined, done, today, 'monday')).toEqual(
    calculateStreaks(done, today),
  )
})

test('a habit with a weekly goal uses it, and the chosen week start', () => {
  const monday = calculateHabitStreaks(2, done, today, 'monday')
  const sunday = calculateHabitStreaks(2, done, today, 'sunday')

  expect(monday).toEqual(calculateWeeklyStreaks(done, today, 2, 'monday'))
  expect(sunday).toEqual(calculateWeeklyStreaks(done, today, 2, 'sunday'))
  expect(monday).not.toEqual(sunday)
})
