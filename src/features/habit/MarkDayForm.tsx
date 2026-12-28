import { useId, useState, type SubmitEvent } from 'react'
import { isCalendarDay, type CalendarDay } from '../../domain/calendarDay.ts'
import type { Streaks } from '../../domain/streaks.ts'
import styles from './habit.module.css'

// Catches slips such as the year 0202, which is a real date but never meant.
const EARLIEST_DAY: CalendarDay = '1900-01-01'

interface MarkDayFormProps {
  positions: Streaks['positions']
  today: CalendarDay
  onToggle: (day: CalendarDay, wasDone: boolean) => void
}

/** Marks any past day, including those too old for the heatmap to show. */
export function MarkDayForm({ positions, today, onToggle }: MarkDayFormProps) {
  // A date input's value is already text like "2026-12-28", or "" while it is
  // incomplete. Using that text, and never its valueAsDate, avoids UTC.
  const [text, setText] = useState('')
  const [hasError, setHasError] = useState(false)
  const inputId = useId()
  const errorId = useId()

  const isAllowed =
    isCalendarDay(text) && text >= EARLIEST_DAY && text <= today
  const isDone = isAllowed && positions.has(text)

  function handleSubmit(event: SubmitEvent) {
    event.preventDefault()
    if (isAllowed) {
      onToggle(text, isDone)
    } else {
      setHasError(true)
    }
  }

  return (
    // noValidate turns off the browser's own pop-up, so the message below is
    // the only one and is the same everywhere.
    <form className={styles.section} onSubmit={handleSubmit} noValidate>
      <label htmlFor={inputId} className={styles.label}>
        Mark another day
      </label>
      <div className={styles.fields}>
        <input
          id={inputId}
          type="date"
          className={styles.dateInput}
          value={text}
          min={EARLIEST_DAY}
          max={today}
          onChange={(event) => {
            setText(event.target.value)
            setHasError(false)
          }}
          aria-invalid={hasError}
          aria-describedby={hasError ? errorId : undefined}
        />
        <button type="submit" className="button button-primary">
          {isDone ? 'Unmark' : 'Mark as done'}
        </button>
      </div>
      {hasError && (
        <p id={errorId} role="alert" className={styles.fieldError}>
          Enter a date from 1900 up to today.
        </p>
      )}
    </form>
  )
}
