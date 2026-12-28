import { addMilliseconds } from 'date-fns'
import { describe, expect, test } from 'vitest'
import { daysOfYear } from '../test/daysOfYear.ts'
import {
  addCalendarDays,
  formatDay,
  isCalendarDay,
  millisecondsUntilNextDay,
  toCalendarDay,
} from './calendarDay.ts'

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

describe('millisecondsUntilNextDay', () => {
  test('counts down to midnight', () => {
    const twoMinutes = 2 * 60 * 1000

    expect(millisecondsUntilNextDay(new Date(2026, 11, 28, 23, 58))).toBe(
      twoMinutes,
    )
  })

  // On these days a fixed 24 hours would be wrong in New York or Cairo.
  test.each([
    { name: 'an ordinary day', now: new Date(2026, 11, 28, 0, 30) },
    { name: 'New York, 23 hours long', now: new Date(2026, 2, 8, 0, 30) },
    { name: 'New York, 25 hours long', now: new Date(2026, 10, 1, 0, 30) },
    {
      name: 'Cairo, before a skipped midnight',
      now: new Date(2026, 3, 23, 12),
    },
    { name: 'Cairo, 25 hours long', now: new Date(2026, 9, 29, 0, 30) },
  ])('lands exactly on the start of the next day: $name', ({ now }) => {
    const wait = millisecondsUntilNextDay(now)
    const today = toCalendarDay(now)

    expect(toCalendarDay(addMilliseconds(now, wait - 1))).toBe(today)
    expect(toCalendarDay(addMilliseconds(now, wait))).toBe(
      addCalendarDays(today, 1),
    )
  })
})

describe('isCalendarDay', () => {
  test.each(['2026-12-28', '2028-02-29', '1999-01-01'])('accepts %s', (text) => {
    expect(isCalendarDay(text)).toBe(true)
  })

  test.each([
    ['', 'empty'],
    ['2026-02-29', 'not a leap year'],
    ['2026-13-01', 'no such month'],
    ['2026-1-5', 'missing zeros'],
    ['28/12/2026', 'another format'],
    ['2026-12-28T10:00', 'has a time'],
  ])('rejects "%s": %s', (text) => {
    expect(isCalendarDay(text)).toBe(false)
  })
})

test('formatDay writes the day out in full, with the right weekday', () => {
  expect(formatDay('2026-12-28')).toBe('Monday 28 December 2026')
  // The day Cairo skips midnight.
  expect(formatDay('2026-04-24')).toBe('Friday 24 April 2026')
})
