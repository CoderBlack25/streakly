import { describe, expect, test } from 'vitest'
import { daysOfYear } from '../test/daysOfYear.ts'
import { addCalendarDays, toCalendarDay } from './calendarDay.ts'

describe('toCalendarDay', () => {
  // Month indexes start at 0 in JavaScript, so 11 is December.
  test.each([
    {
      name: 'an ordinary night',
      before: new Date(2026, 11, 28, 23, 58),
      after: new Date(2026, 11, 29, 0, 2),
      expected: ['2026-12-28', '2026-12-29'],
    },
    {
      name: 'the night the clocks go forward in New York',
      before: new Date(2026, 2, 7, 23, 58),
      after: new Date(2026, 2, 8, 0, 2),
      expected: ['2026-03-07', '2026-03-08'],
    },
    {
      name: 'the night the clocks go back in New York',
      before: new Date(2026, 9, 31, 23, 58),
      after: new Date(2026, 10, 1, 0, 2),
      expected: ['2026-10-31', '2026-11-01'],
    },
    {
      name: 'the night Cairo skips midnight',
      before: new Date(2026, 3, 23, 23, 58),
      after: new Date(2026, 3, 24, 0, 2),
      expected: ['2026-04-23', '2026-04-24'],
    },
  ])(
    'puts 11:58 PM and 12:02 AM on different days: $name',
    ({ before, after, expected }) => {
      expect([toCalendarDay(before), toCalendarDay(after)]).toEqual(expected)
    },
  )

  test('pads single-digit months and days', () => {
    expect(toCalendarDay(new Date(2026, 0, 5, 12))).toBe('2026-01-05')
  })
})

describe('addCalendarDays', () => {
  // Walking a whole year crosses both clock changes, every month end and, in
  // 2028, a leap day.
  test.each([2026, 2028])('steps through every day of %i', (year) => {
    const days = daysOfYear(year)

    expect(days.slice(0, -1).map((day) => addCalendarDays(day, 1))).toEqual(
      days.slice(1),
    )
    expect(days.slice(1).map((day) => addCalendarDays(day, -1))).toEqual(
      days.slice(0, -1),
    )
  })

  test('crosses a year boundary', () => {
    expect(addCalendarDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addCalendarDays('2027-01-01', -1)).toBe('2026-12-31')
  })
})
