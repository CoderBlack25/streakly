import type { CalendarDay } from '../domain/calendarDay.ts'

/**
 * Lists every day of a year by counting through month lengths.
 *
 * It deliberately avoids Date and date-fns. The app's date functions are checked
 * against this list, so it must not be able to share a bug with them.
 */
export function daysOfYear(year: number): CalendarDay[] {
  const isLeapYear = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
  const monthLengths = [
    31,
    isLeapYear ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ]

  return monthLengths.flatMap((length, monthIndex) =>
    Array.from({ length }, (_, dayIndex) => {
      const month = String(monthIndex + 1).padStart(2, '0')
      const day = String(dayIndex + 1).padStart(2, '0')
      return `${year}-${month}-${day}` as CalendarDay
    }),
  )
}
