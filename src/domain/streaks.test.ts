import { describe, expect, test } from 'vitest'
import { daysOfYear } from '../test/daysOfYear.ts'
import type { CalendarDay } from './calendarDay.ts'
import { calculateStreaks, dayShade, shadeLevel } from './streaks.ts'

const today = '2026-12-28'

/** Turns day numbers into December 2026 dates, to keep the examples short. */
function december(...dayNumbers: number[]): CalendarDay[] {
  return dayNumbers.map(
    (day) => `2026-12-${String(day).padStart(2, '0')}` as CalendarDay,
  )
}

describe('calculateStreaks', () => {
  // The first eight cases are the table at the end of docs/streak-rules.md.
  test.each([
    {
      name: 'no completions',
      done: [],
      expected: { current: 0, longest: 0, status: 'none' },
    },
    {
      name: 'one completion, today',
      done: december(28),
      expected: { current: 1, longest: 1, status: 'safe' },
    },
    {
      name: 'a streak including today',
      done: december(26, 27, 28),
      expected: { current: 3, longest: 3, status: 'safe' },
    },
    {
      name: 'a streak ending yesterday',
      done: december(25, 26, 27),
      expected: { current: 3, longest: 3, status: 'atRisk' },
    },
    {
      name: 'a streak that ended earlier',
      done: december(24, 25, 26),
      expected: { current: 0, longest: 3, status: 'none' },
    },
    {
      name: 'a broken streak with a longer run in the past',
      done: december(20, 21, 22, 23, 27, 28),
      expected: { current: 2, longest: 4, status: 'safe' },
    },
    {
      name: 'yesterday marked after today',
      done: december(28, 27),
      expected: { current: 2, longest: 2, status: 'safe' },
    },
    {
      name: 'a future date next to today',
      done: december(27, 28, 29),
      expected: { current: 2, longest: 2, status: 'safe' },
    },
    {
      name: 'only future dates, in a longer run than any real one',
      done: december(20, 29, 30, 31),
      expected: { current: 0, longest: 1, status: 'none' },
    },
    {
      name: 'one completion, long ago',
      done: december(3),
      expected: { current: 0, longest: 1, status: 'none' },
    },
    {
      name: 'unsorted input',
      done: december(27, 21, 28, 20, 26, 22, 23),
      expected: { current: 3, longest: 4, status: 'safe' },
    },
    {
      name: 'the same day given twice',
      done: december(27, 28, 28),
      expected: { current: 2, longest: 2, status: 'safe' },
    },
  ] as const)('$name', ({ done, expected }) => {
    expect(calculateStreaks(done, today)).toMatchObject(expected)
  })

  test('unmarking a day in the middle recalculates both streaks', () => {
    const before = calculateStreaks(december(24, 25, 26, 27, 28), today)
    const after = calculateStreaks(december(24, 25, 27, 28), today)

    expect([before.current, before.longest]).toEqual([5, 5])
    expect([after.current, after.longest]).toEqual([2, 2])
  })

  // Each run crosses a clock change in New York or Cairo.
  test.each<{ name: string; run: CalendarDay[] }>([
    {
      name: 'New York, forward',
      run: ['2026-03-07', '2026-03-08', '2026-03-09'],
    },
    {
      name: 'New York, back',
      run: ['2026-10-31', '2026-11-01', '2026-11-02'],
    },
    {
      name: 'Cairo, forward at midnight',
      run: ['2026-04-23', '2026-04-24', '2026-04-25'],
    },
    {
      name: 'Cairo, back at midnight',
      run: ['2026-10-28', '2026-10-29', '2026-10-30', '2026-10-31'],
    },
  ])('a clock change does not break a streak: $name', ({ run }) => {
    const lastDay = run.at(-1)!

    expect(calculateStreaks(run, lastDay)).toMatchObject({
      current: run.length,
      longest: run.length,
      status: 'safe',
    })
  })

  test('a streak continues across a leap day and a new year', () => {
    expect(
      calculateStreaks(['2028-02-28', '2028-02-29', '2028-03-01'], '2028-03-01')
        .current,
    ).toBe(3)
    expect(
      calculateStreaks(['2026-12-31', '2027-01-01'], '2027-01-01').current,
    ).toBe(2)
  })

  test('numbers each done day by its position in its own run', () => {
    const { positions } = calculateStreaks(
      december(28, 20, 21, 22, 27, 29),
      today,
    )

    // 29 December is in the future, so it has no position.
    expect(Object.fromEntries(positions)).toEqual({
      '2026-12-20': 1,
      '2026-12-21': 2,
      '2026-12-22': 3,
      '2026-12-27': 1,
      '2026-12-28': 2,
    })
  })
})

test('says that it counts days, and whether today is done', () => {
  expect(calculateStreaks(december(27, 28), today)).toMatchObject({
    unit: 'day',
    isDoneToday: true,
  })
  expect(calculateStreaks(december(27), today).isDoneToday).toBe(false)
})

test('dayShade tells a day in no streak from a day that is not done', () => {
  // Position 0 is a done day in a week that missed its goal.
  const positions = new Map<CalendarDay, number>([
    ['2026-12-20', 0],
    ['2026-12-21', 1],
    ['2026-12-22', 7],
  ])

  expect(december(19, 20, 21, 22).map((day) => dayShade(positions, day))).toEqual(
    [0, 1, 1, 4],
  )
})

describe('shadeLevel', () => {
  test.each([
    [0, 0],
    [1, 1],
    [2, 2],
    [3, 2],
    [4, 3],
    [6, 3],
    [7, 4],
    [400, 4],
  ])('position %i has shade level %i', (position, level) => {
    expect(shadeLevel(position)).toBe(level)
  })

  // The heatmap relies on this to redraw only a few cells after a toggle.
  test('unmarking a day changes only its shade and the next six', () => {
    const allDays = december(...Array.from({ length: 28 }, (_, i) => i + 1))
    const withoutTenth = allDays.filter((day) => day !== '2026-12-10')
    const before = calculateStreaks(allDays, today).positions
    const after = calculateStreaks(withoutTenth, today).positions

    const changed = allDays.filter(
      (day) =>
        shadeLevel(before.get(day) ?? 0) !== shadeLevel(after.get(day) ?? 0),
    )

    expect(changed).toEqual(december(10, 11, 12, 13, 14, 15, 16))
  })
})

test('counts every day of a run across clock changes and a leap day', () => {
  const days = [...daysOfYear(2027), ...daysOfYear(2028)]

  const { positions, longest } = calculateStreaks(days, '2028-12-31')

  expect(longest).toBe(365 + 366)
  expect([...positions]).toEqual(days.map((day, index) => [day, index + 1]))
})
