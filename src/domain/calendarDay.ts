import {
  addDays,
  differenceInMilliseconds,
  format,
  formatISO,
  isValid,
  parseISO,
  startOfDay,
} from 'date-fns'

/**
 * A day on the calendar, written YYYY-MM-DD. It has no time and no timezone, so
 * it means the same day wherever the user goes.
 *
 * The type only allows strings shaped like "2026-12-28", which stops ordinary
 * text being passed by mistake. It can't tell that "2026-99-99" isn't real.
 *
 * Because the year comes first and every part has a fixed length, alphabetical
 * order is also date order. That is why days can be compared with < and >, and
 * sorted with a plain sort().
 */
export type CalendarDay = `${number}-${number}-${number}`

/**
 * Returns the day that a moment falls on in the user's own timezone.
 *
 * Despite the similar name, date-fns' formatISO() is not toISOString(). It reads
 * the local year, month and day. toISOString() would read them in UTC: at
 * 12:02 AM in Lagos (UTC+1) it is still 11:02 PM the day before in UTC, so it
 * would return yesterday.
 *
 * format(moment, 'yyyy-MM-dd') gives the same answer but takes about six times
 * as long, which adds up over years of history.
 */
export function toCalendarDay(moment: Date): CalendarDay {
  return formatISO(moment, { representation: 'date' }) as CalendarDay
}

/**
 * Moves forward by a number of calendar days, or back if it is negative.
 *
 * It never adds 24 hours, because a day is 23 or 25 hours long when the clocks
 * change. addDays() changes the day of the month instead, and leaves month
 * ends and leap years to JavaScript's own calendar.
 *
 * parseISO() reads "2026-12-28" as local time. new Date("2026-12-28") would
 * read it as UTC, which is still 27 December in New York.
 */
export function addCalendarDays(day: CalendarDay, amount: number): CalendarDay {
  return toCalendarDay(addDays(parseISO(day), amount))
}

/**
 * Returns how long until the user's calendar moves to the next day.
 *
 * This is the one place that needs real elapsed time, because a timer counts
 * milliseconds. The answer isn't "24 hours minus the time now", since a day can
 * be 23 or 25 hours long. startOfDay() also copes with places such as Cairo,
 * where one day a year starts at 1 AM because midnight is skipped.
 */
export function millisecondsUntilNextDay(now: Date): number {
  return differenceInMilliseconds(startOfDay(addDays(now, 1)), now)
}

/**
 * Checks that text, such as what someone typed, is a real day.
 *
 * The pattern checks the shape, because parseISO() also accepts other formats
 * and times. isValid() then rejects days that don't exist, like 30 February.
 *
 * "text is CalendarDay" tells TypeScript that when this returns true, the text
 * can be used as a CalendarDay from there on.
 */
export function isCalendarDay(text: string): text is CalendarDay {
  return /^\d{4}-\d{2}-\d{2}$/.test(text) && isValid(parseISO(text))
}

/** Writes a day in full, such as "Monday 28 December 2026". */
export function formatDay(day: CalendarDay): string {
  return format(parseISO(day), 'EEEE d MMMM yyyy')
}
