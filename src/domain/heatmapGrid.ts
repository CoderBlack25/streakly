import { eachDayOfInterval, format, getDay, parseISO, subYears } from 'date-fns'
import {
  addCalendarDays,
  toCalendarDay,
  type CalendarDay,
} from './calendarDay.ts'

export type WeekStart = 'sunday' | 'monday'

export interface GridCell {
  day: CalendarDay
  /** The week, counting from 0 on the left. */
  column: number
  /** The day of the week, counting from 0 at the top. */
  row: number
}

export interface HeatmapGrid {
  cells: GridCell[]
  columnCount: number
  monthLabels: { text: string; column: number }[]
  weekdayLabels: { text: string; row: number }[]
}

const DAYS_IN_WEEK = 7

/** Two labels closer together than this would overlap. */
const MIN_COLUMNS_BETWEEN_MONTHS = 2

/** Every other weekday, so the labels have room. The numbers match getDay(). */
const LABELLED_WEEKDAYS = [
  { text: 'Mon', weekday: 1 },
  { text: 'Wed', weekday: 3 },
  { text: 'Fri', weekday: 5 },
]

/**
 * Lays out the 12 months ending today as columns of weeks.
 *
 * It knows nothing about completions, so the result only changes when the date
 * or the week start does.
 */
export function createHeatmapGrid(
  today: CalendarDay,
  weekStart: WeekStart,
): HeatmapGrid {
  // The day after this date last year, so the range is exactly 12 months and
  // doesn't show the same date twice.
  const firstDay = addCalendarDays(
    toCalendarDay(subYears(parseISO(today), 1)),
    1,
  )
  const days = eachDayOfInterval({
    start: parseISO(firstDay),
    end: parseISO(today),
  })

  const firstRow = toRow(getDay(parseISO(firstDay)), weekStart)

  const cells = days.map((date, index) => {
    // Count squares from the top of the first column. If the range starts on
    // row 2, its first day is square 2, the next is 3, and so on. Every seven
    // squares fill a column, so dividing by 7 gives the column and the
    // remainder gives the row.
    const square = firstRow + index
    return {
      day: toCalendarDay(date),
      column: Math.floor(square / DAYS_IN_WEEK),
      row: square % DAYS_IN_WEEK,
    }
  })

  return {
    cells,
    columnCount: Math.ceil((firstRow + days.length) / DAYS_IN_WEEK),
    monthLabels: createMonthLabels(cells),
    weekdayLabels: LABELLED_WEEKDAYS.map(({ text, weekday }) => ({
      text,
      row: toRow(weekday, weekStart),
    })),
  }
}

/**
 * Converts getDay()'s number, where Sunday is always 0, into a row.
 *
 * With Monday first, every day moves up by one and Sunday (0 - 1 = -1) has to
 * wrap round to the bottom. Adding 7 before taking the remainder does that.
 */
function toRow(weekday: number, weekStart: WeekStart): number {
  const firstWeekday = weekStart === 'monday' ? 1 : 0
  return (weekday - firstWeekday + DAYS_IN_WEEK) % DAYS_IN_WEEK
}

function createMonthLabels(cells: GridCell[]): HeatmapGrid['monthLabels'] {
  // A label goes above the first cell of the range and the 1st of each month.
  const labels = cells
    .filter((cell, index) => index === 0 || cell.day.endsWith('-01'))
    .map((cell) => ({
      text: format(parseISO(cell.day), 'MMM'),
      column: cell.column,
    }))

  // Only the first month can be cut short by the range, so it is the only label
  // that can be too close to the next one.
  const [first, second] = labels
  const isCrowded =
    first !== undefined &&
    second !== undefined &&
    second.column - first.column < MIN_COLUMNS_BETWEEN_MONTHS

  return isCrowded ? labels.slice(1) : labels
}
