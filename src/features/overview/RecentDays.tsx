import { addCalendarDays, type CalendarDay } from '../../domain/calendarDay.ts'
import { shadeLevel, type Streaks } from '../../domain/streaks.ts'

const DAY_COUNT = 14
const CELL_SIZE = 10
const CELL_STEP = 12 // the cell plus a gap of 2

interface RecentDaysProps {
  positions: Streaks['positions']
  today: CalendarDay
}

/** A small picture of the last 14 days, oldest on the left. */
export function RecentDays({ positions, today }: RecentDaysProps) {
  const days = Array.from({ length: DAY_COUNT }, (_, index) =>
    addCalendarDays(today, index - (DAY_COUNT - 1)),
  )
  const doneCount = days.filter((day) => positions.has(day)).length

  return (
    <svg
      role="img"
      aria-label={`Done on ${doneCount} of the last ${DAY_COUNT} days`}
      width={DAY_COUNT * CELL_STEP}
      height={CELL_STEP}
      // Lets CSS shrink the whole picture on a small phone, instead of cutting
      // off the right-hand end, which is today.
      viewBox={`0 0 ${DAY_COUNT * CELL_STEP} ${CELL_STEP}`}
    >
      {days.map((day, index) => (
        <rect
          key={day}
          className="day"
          data-shade={shadeLevel(positions.get(day) ?? 0)}
          // Moved in by 1 so that the outline isn't cut off at the edges.
          x={index * CELL_STEP + 1}
          y={1}
          width={CELL_SIZE}
          height={CELL_SIZE}
          rx={2}
        />
      ))}
    </svg>
  )
}
