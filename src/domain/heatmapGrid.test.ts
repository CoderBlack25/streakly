import { describe, expect, test } from 'vitest'
import { daysOfYear } from '../test/daysOfYear.ts'
import type { CalendarDay } from './calendarDay.ts'
import { createHeatmapGrid } from './heatmapGrid.ts'

describe('range', () => {
  test.each<{
    name: string
    today: CalendarDay
    first: CalendarDay
    dayCount: number
  }>([
    {
      name: 'an ordinary year',
      today: '2026-12-28',
      first: '2025-12-29',
      dayCount: 365,
    },
    {
      name: 'today is a leap day',
      today: '2028-02-29',
      first: '2027-03-01',
      dayCount: 366,
    },
    {
      name: 'the range starts on a leap day',
      today: '2029-02-28',
      first: '2028-02-29',
      dayCount: 366,
    },
    {
      name: 'a leap day falls inside the range',
      today: '2028-12-31',
      first: '2028-01-01',
      dayCount: 366,
    },
  ])('covers 12 months ending today: $name', ({ today, first, dayCount }) => {
    const { cells } = createHeatmapGrid(today, 'monday')

    expect(cells.at(0)?.day).toBe(first)
    expect(cells.at(-1)?.day).toBe(today)
    expect(cells).toHaveLength(dayCount)
  })

  test('has every day once, in order, across a year boundary', () => {
    const { cells } = createHeatmapGrid('2026-07-15', 'sunday')
    const expected = [...daysOfYear(2025), ...daysOfYear(2026)].filter(
      (day) => day >= '2025-07-16' && day <= '2026-07-15',
    )

    expect(cells.map((cell) => cell.day)).toEqual(expected)
  })
})

describe('cell positions', () => {
  // 28 December 2026 is a Monday, and so is 29 December 2025.
  test('puts Monday in the top row when weeks start on Monday', () => {
    const grid = createHeatmapGrid('2026-12-28', 'monday')

    expect(grid.cells.at(0)).toEqual({ day: '2025-12-29', column: 0, row: 0 })
    expect(grid.cells.at(-1)).toEqual({ day: '2026-12-28', column: 52, row: 0 })
    expect(grid.columnCount).toBe(53)
  })

  test('puts Monday in the second row when weeks start on Sunday', () => {
    const grid = createHeatmapGrid('2026-12-28', 'sunday')

    expect(grid.cells.at(0)).toEqual({ day: '2025-12-29', column: 0, row: 1 })
    expect(grid.cells.at(-1)).toEqual({ day: '2026-12-28', column: 52, row: 1 })
    expect(grid.columnCount).toBe(53)
  })

  test('puts Sunday in the bottom row when weeks start on Monday', () => {
    // 27 December 2026 and 28 December 2025 are both Sundays. Sunday is 0 in
    // JavaScript, so without wrapping round it would land on row -1.
    const grid = createHeatmapGrid('2026-12-27', 'monday')

    expect(grid.cells.at(0)).toEqual({ day: '2025-12-28', column: 0, row: 6 })
    expect(grid.cells.at(-1)).toEqual({ day: '2026-12-27', column: 52, row: 6 })
    expect(grid.columnCount).toBe(53)
  })

  test('starts a new column on the first day of each week', () => {
    // 4 January 2026 is a Sunday.
    const place = (weekStart: 'sunday' | 'monday', day: CalendarDay) => {
      const cell = createHeatmapGrid('2026-12-28', weekStart).cells.find(
        (candidate) => candidate.day === day,
      )
      return [cell?.column, cell?.row]
    }

    expect(place('monday', '2026-01-04')).toEqual([0, 6])
    expect(place('monday', '2026-01-05')).toEqual([1, 0])
    expect(place('sunday', '2026-01-03')).toEqual([0, 6])
    expect(place('sunday', '2026-01-04')).toEqual([1, 0])
  })

  test('leaves no cells outside the range in the partial weeks', () => {
    // The range runs from a Wednesday to a Wednesday.
    const { cells, columnCount } = createHeatmapGrid('2026-07-15', 'monday')
    const rowsIn = (column: number) =>
      cells.filter((cell) => cell.column === column).map((cell) => cell.row)

    expect(rowsIn(0)).toEqual([2, 3, 4, 5, 6])
    expect(rowsIn(1)).toEqual([0, 1, 2, 3, 4, 5, 6])
    expect(rowsIn(columnCount - 1)).toEqual([0, 1, 2])
  })

  test('needs 54 columns when a leap year starts on the last day of a week', () => {
    // 1 January 2028 is a Saturday, alone in its Sunday-to-Saturday week.
    expect(createHeatmapGrid('2028-12-31', 'sunday').columnCount).toBe(54)
    expect(createHeatmapGrid('2028-12-31', 'monday').columnCount).toBe(53)
  })
})

describe('labels', () => {
  test('puts each month above the column holding its first day', () => {
    // The range has only three days of December 2025, so its label would sit on
    // top of January's and is left out.
    expect(createHeatmapGrid('2026-12-28', 'monday').monthLabels).toEqual([
      { text: 'Jan', column: 0 },
      { text: 'Feb', column: 4 },
      { text: 'Mar', column: 8 },
      { text: 'Apr', column: 13 },
      { text: 'May', column: 17 },
      { text: 'Jun', column: 22 },
      { text: 'Jul', column: 26 },
      { text: 'Aug', column: 30 },
      { text: 'Sep', column: 35 },
      { text: 'Oct', column: 39 },
      { text: 'Nov', column: 43 },
      { text: 'Dec', column: 48 },
    ])
  })

  test('labels a partial first month when there is room', () => {
    const { monthLabels } = createHeatmapGrid('2026-07-15', 'monday')

    expect(monthLabels.slice(0, 2)).toEqual([
      { text: 'Jul', column: 0 },
      { text: 'Aug', column: 2 },
    ])
    expect(monthLabels.at(-1)).toEqual({ text: 'Jul', column: 50 })
  })

  test('moves the weekday labels with the week start', () => {
    expect(createHeatmapGrid('2026-12-28', 'monday').weekdayLabels).toEqual([
      { text: 'Mon', row: 0 },
      { text: 'Wed', row: 2 },
      { text: 'Fri', row: 4 },
    ])
    expect(createHeatmapGrid('2026-12-28', 'sunday').weekdayLabels).toEqual([
      { text: 'Mon', row: 1 },
      { text: 'Wed', row: 3 },
      { text: 'Fri', row: 5 },
    ])
  })
})
