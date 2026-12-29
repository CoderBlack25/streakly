import { useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { formatDay, type CalendarDay } from '../../domain/calendarDay.ts'
import type { Streaks } from '../../domain/streaks.ts'
import { describePosition } from '../../domain/streakText.ts'
import styles from './habit.module.css'

const DAYS_PER_STEP = 30

interface HistoryListProps {
  streaks: Streaks
  onToggle: (day: CalendarDay, wasDone: boolean) => void
}

/** Every done day as text, for anyone who can't use or doesn't want a heatmap. */
export function HistoryList({ streaks, onToggle }: HistoryListProps) {
  const [visibleCount, setVisibleCount] = useState(DAYS_PER_STEP)
  const headingId = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  const list = useRef<HTMLUListElement>(null)

  // positions runs from the oldest day to the newest, so turn it round.
  const newestFirst = [...streaks.positions].reverse()

  function unmark(day: CalendarDay) {
    onToggle(day, true)
    // The button that was pressed is about to disappear with its row.
    heading.current?.focus()
  }

  function showOlderDays() {
    // Update the page now, so the first of the new rows exists to be focused.
    flushSync(() => setVisibleCount(visibleCount + DAYS_PER_STEP))
    list.current?.children[visibleCount]?.querySelector('button')?.focus()
  }

  return (
    <section className={styles.section}>
      <h2 ref={heading} id={headingId} tabIndex={-1}>
        History
      </h2>
      {newestFirst.length === 0 ? (
        <p className={styles.muted}>No days marked yet.</p>
      ) : (
        <ul ref={list} className={styles.history} aria-labelledby={headingId}>
          {newestFirst.slice(0, visibleCount).map(([day, position]) => (
            <li key={day}>
              <p>
                {formatDay(day)}{' '}
                <span className={styles.muted}>
                  {describePosition(position, streaks.unit)}
                </span>
              </p>
              <button
                type="button"
                className="button"
                aria-label={`Unmark ${formatDay(day)}`}
                onClick={() => unmark(day)}
              >
                Unmark
              </button>
            </li>
          ))}
        </ul>
      )}
      {newestFirst.length > visibleCount && (
        <button type="button" className="button" onClick={showOlderDays}>
          Show older days
        </button>
      )}
    </section>
  )
}
