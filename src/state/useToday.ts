import { useEffect, useState } from 'react'
import {
  millisecondsUntilNextDay,
  toCalendarDay,
  type CalendarDay,
} from '../domain/calendarDay.ts'

/** Returns today's date, and re-renders the component when the date changes. */
export function useToday(): CalendarDay {
  const [today, setToday] = useState(() => toCalendarDay(new Date()))

  useEffect(() => {
    let timer: number | undefined

    function waitForMidnight() {
      window.clearTimeout(timer)
      timer = window.setTimeout(
        checkDate,
        millisecondsUntilNextDay(new Date()),
      )
    }

    function checkDate() {
      // Setting the same date again does nothing, so checking often is cheap.
      setToday(toCalendarDay(new Date()))
      waitForMidnight()
    }

    waitForMidnight()

    // Timers stop while a computer sleeps, and browsers slow them down in
    // background tabs, so midnight can pass unnoticed. Checking again when the
    // user comes back covers that, and also a change of timezone.
    document.addEventListener('visibilitychange', checkDate)
    window.addEventListener('focus', checkDate)

    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', checkDate)
      window.removeEventListener('focus', checkDate)
    }
  }, [])

  return today
}
