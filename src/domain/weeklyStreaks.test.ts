import { describe, expect, test } from 'vitest'
import { daysOfYear } from '../test/daysOfYear.ts'
import { addCalendarDays, type CalendarDay } from './calendarDay.ts'
import type { WeekStart } from './heatmapGrid.ts'
import { dayShade } from './streaks.ts'
import { calculateWeeklyStreaks } from './weeklyStreaks.ts'

// Mondays 14, 21 and 28 December 2026 each start a week.
const thursday: CalendarDay = '2026-12-31'
const friday: CalendarDay = '2027-01-01'
const saturday: CalendarDay = '2027-01-02'
const sunday: CalendarDay = '2027-01-03'

/** Turns day numbers into December 2026 dates, to keep the examples short. */
function december(...dayNumbers: number[]): CalendarDay[] {
  return dayNumbers.map(
    (day) => `2026-12-${String(day).padStart(2, '0')}` as CalendarDay,
  )
}

/** Three days in each of the two weeks before the one with Thursday in it. */
const twoGoodWeeks = december(14, 16, 18, 21, 23, 25)

/** The given number of days in a row, starting on the first one. */
const daysFrom = (firstDay: CalendarDay, length: number) =>
  Array.from({ length }, (_, index) => addCalendarDays(firstDay, index))

describe('with a goal of 3 days a week, starting on Monday', () => {
  // The first four cases are the table at the end of docs/streak-rules.md.
  test.each<{
    name: string
    today: CalendarDay
    done: CalendarDay[]
    expected: { current: number; longest: number; status: string }
  }>([
    {
      name: 'this week has met the goal',
      today: thursday,
      done: [...twoGoodWeeks, ...december(28, 29, 30)],
      expected: { current: 3, longest: 3, status: 'safe' },
    },
    {
      name: 'this week has days to spare',
      today: thursday,
      done: [...twoGoodWeeks, ...december(28)],
      expected: { current: 2, longest: 2, status: 'safe' },
    },
    {
      name: 'every day left is needed, including today',
      today: friday,
      done: twoGoodWeeks,
      expected: { current: 2, longest: 2, status: 'atRisk' },
    },
    {
      name: 'too few days are left',
      today: saturday,
      done: twoGoodWeeks,
      expected: { current: 0, longest: 2, status: 'none' },
    },
    {
      name: 'no completions',
      today: thursday,
      done: [],
      expected: { current: 0, longest: 0, status: 'none' },
    },
    {
      name: 'no streak yet, with every day left needed for a first one',
      today: friday,
      done: [],
      expected: { current: 0, longest: 0, status: 'none' },
    },
    {
      name: 'today is done, and every day after it is needed',
      today: saturday,
      done: [...twoGoodWeeks, friday, saturday],
      expected: { current: 2, longest: 2, status: 'safe' },
    },
    {
      name: 'today is done, but too few days are left',
      today: saturday,
      done: [...twoGoodWeeks, saturday],
      expected: { current: 0, longest: 2, status: 'none' },
    },
    {
      name: 'the last day of the week is needed',
      today: sunday,
      done: [...twoGoodWeeks, friday, saturday],
      expected: { current: 2, longest: 2, status: 'atRisk' },
    },
    {
      name: 'the last day of the week meets the goal',
      today: sunday,
      done: [...twoGoodWeeks, friday, saturday, sunday],
      expected: { current: 3, longest: 3, status: 'safe' },
    },
    {
      name: 'a missed week between two good ones',
      today: thursday,
      done: december(14, 16, 18, 21, 23, 28, 29, 30),
      expected: { current: 1, longest: 1, status: 'safe' },
    },
    {
      name: 'extra days, which do not make up for the next week',
      today: thursday,
      done: december(14, 15, 16, 17, 18, 19, 20, 21, 23),
      expected: { current: 0, longest: 1, status: 'none' },
    },
    {
      name: 'the same day given twice',
      today: thursday,
      done: [...twoGoodWeeks, ...december(28, 28, 28)],
      expected: { current: 2, longest: 2, status: 'safe' },
    },
    {
      name: 'unsorted input',
      today: thursday,
      done: december(30, 14, 25, 29, 18, 21, 28, 16, 23),
      expected: { current: 3, longest: 3, status: 'safe' },
    },
    {
      name: 'future days, which do not count towards this week',
      today: thursday,
      done: [...twoGoodWeeks, ...december(28), friday, saturday],
      expected: { current: 2, longest: 2, status: 'safe' },
    },
  ])('$name', ({ today, done, expected }) => {
    expect(calculateWeeklyStreaks(done, today, 3, 'monday')).toMatchObject(
      expected,
    )
  })

  test('says how this week is going, and whether today is done', () => {
    const done = [...twoGoodWeeks, ...december(28, 29, 30), friday]

    // The goal is met, so the streak is safe, but today itself isn't done.
    expect(calculateWeeklyStreaks(done, thursday, 3, 'monday')).toMatchObject({
      unit: 'week',
      status: 'safe',
      isDoneToday: false,
      thisWeek: { done: 3, goal: 3 },
    })
    expect(calculateWeeklyStreaks(done, friday, 3, 'monday')).toMatchObject({
      isDoneToday: true,
      thisWeek: { done: 4, goal: 3 },
    })
  })
})

describe('the day that weeks start on', () => {
  test('decides which days count together', () => {
    // A Saturday and a Sunday: the same week, or the end of one and the start
    // of the next.
    const weekend = december(26, 27)

    expect(
      calculateWeeklyStreaks(weekend, thursday, 2, 'monday').longest,
    ).toBe(1)
    expect(
      calculateWeeklyStreaks(weekend, thursday, 2, 'sunday').longest,
    ).toBe(0)
  })

  test('decides how many days are left', () => {
    const done = december(20, 22)

    // On Sunday 27 December a Monday week is ending and a Sunday week begins.
    expect(
      calculateWeeklyStreaks(done, '2026-12-27', 1, 'monday'),
    ).toMatchObject({ current: 2, status: 'safe', thisWeek: { done: 1 } })
    expect(
      calculateWeeklyStreaks(done, '2026-12-27', 1, 'sunday'),
    ).toMatchObject({ current: 1, status: 'safe', thisWeek: { done: 0 } })
  })
})

describe('positions', () => {
  test('are the place of the week in its run, or 0 if it missed the goal', () => {
    const { positions } = calculateWeeklyStreaks(
      [...december(1), ...twoGoodWeeks, ...december(28)],
      thursday,
      3,
      'monday',
    )

    expect(Object.fromEntries(positions)).toEqual({
      '2026-12-01': 0,
      '2026-12-14': 1,
      '2026-12-16': 1,
      '2026-12-18': 1,
      '2026-12-21': 2,
      '2026-12-23': 2,
      '2026-12-25': 2,
      // Not met yet, but it still can be.
      '2026-12-28': 3,
    })
  })

  test('are 0 this week once the goal is out of reach', () => {
    const { positions } = calculateWeeklyStreaks(
      [...twoGoodWeeks, ...december(28)],
      sunday,
      3,
      'monday',
    )

    expect(positions.get('2026-12-28')).toBe(0)
    expect(positions.get('2026-12-25')).toBe(2)
  })

  // The heatmap relies on this to redraw only part of the grid after a toggle.
  test('unmarking a day changes only the shades of its week and the next six', () => {
    // Monday, Wednesday and Friday for ten weeks.
    const weeks = Array.from({ length: 10 }, (_, week) =>
      [0, 2, 4].map((day) => addCalendarDays('2026-10-19', week * 7 + day)),
    )
    const allDays = weeks.flat()
    const unmarked = addCalendarDays('2026-10-19', 14) // Monday of week 3
    const before = calculateWeeklyStreaks(
      allDays,
      '2026-12-27',
      3,
      'monday',
    ).positions
    const after = calculateWeeklyStreaks(
      allDays.filter((day) => day !== unmarked),
      '2026-12-27',
      3,
      'monday',
    ).positions

    const changed = allDays.filter(
      (day) => dayShade(before, day) !== dayShade(after, day),
    )

    expect(changed).toEqual(weeks.slice(2, 9).flat())
  })
})

// Each set of three weeks includes a clock change, a leap day or a new year.
describe.each<{ name: string; firstMonday: CalendarDay }>([
  { name: 'New York, forward', firstMonday: '2026-03-02' },
  { name: 'New York, back', firstMonday: '2026-10-26' },
  { name: 'Cairo, forward at midnight', firstMonday: '2026-04-13' },
  { name: 'Cairo, back at midnight', firstMonday: '2026-10-19' },
  { name: 'a leap day', firstMonday: '2028-02-21' },
  { name: 'a new year', firstMonday: '2026-12-21' },
])('three full weeks across $name', ({ firstMonday }) => {
  test.each<{ weekStart: WeekStart; offset: number }>([
    { weekStart: 'monday', offset: 0 },
    { weekStart: 'sunday', offset: -1 },
  ])('are a streak of 3, starting on $weekStart', ({ weekStart, offset }) => {
    const days = daysFrom(addCalendarDays(firstMonday, offset), 21)
    const today = days.at(-1)!

    const streaks = calculateWeeklyStreaks(days, today, 6, weekStart)

    expect(streaks).toMatchObject({
      current: 3,
      longest: 3,
      status: 'safe',
      thisWeek: { done: 7 },
    })
    expect([...streaks.positions.values()]).toEqual(
      [1, 2, 3].flatMap((place) => Array<number>(7).fill(place)),
    )
  })
})

test('counts every week of two years', () => {
  const days = [...daysOfYear(2027), ...daysOfYear(2028)]

  // 1 January 2027 is a Friday, so the first week has only 3 days. The other
  // 728 days are exactly 104 weeks.
  expect(
    calculateWeeklyStreaks(days, '2028-12-31', 6, 'monday'),
  ).toMatchObject({ current: 104, longest: 104 })
})
