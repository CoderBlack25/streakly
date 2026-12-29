import {
  memo,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react'
import {
  addCalendarDays,
  formatDay,
  type CalendarDay,
} from '../../domain/calendarDay.ts'
import { createHeatmapGrid, type WeekStart } from '../../domain/heatmapGrid.ts'
import {
  dayShade,
  type ShadeLevel,
  type Streaks,
} from '../../domain/streaks.ts'
import { describePosition } from '../../domain/streakText.ts'
import styles from './heatmap.module.css'

const CELL_SIZE = 12
const CELL_STEP = 15 // a cell plus the gap of 3 after it
const MONTH_LABEL_HEIGHT = 20
const WEEKDAY_LABEL_WIDTH = 32
const EDGE = 3 // room around the cells for the focus ring
const ROWS = [0, 1, 2, 3, 4, 5, 6]
const HEIGHT = MONTH_LABEL_HEIGHT + ROWS.length * CELL_STEP + EDGE

/** How many days each arrow key moves. A column is a week, so sideways is 7. */
const daysToMove: Record<string, number> = {
  ArrowUp: -1,
  ArrowDown: 1,
  ArrowLeft: -7,
  ArrowRight: 7,
}

const toX = (column: number) => EDGE + column * CELL_STEP
const toY = (row: number) => MONTH_LABEL_HEIGHT + row * CELL_STEP

interface HeatmapProps {
  /** The id of the heading that names this heatmap. */
  labelledBy: string
  streaks: Streaks
  today: CalendarDay
  weekStart: WeekStart
  onToggle: (day: CalendarDay, wasDone: boolean) => void
}

export function Heatmap({
  labelledBy,
  streaks,
  today,
  weekStart,
  onToggle,
}: HeatmapProps) {
  const { positions, status, unit } = streaks
  const scroller = useRef<HTMLDivElement>(null)
  // The day that has, or last had, keyboard focus.
  const [lastFocusedDay, setLastFocusedDay] = useState<CalendarDay | null>(null)
  // The day under the pointer or in focus, described below the heatmap.
  const [describedDay, setDescribedDay] = useState<CalendarDay | null>(null)

  // Only the date and the week start affect the layout, so nothing else, such
  // as toggling a day, makes it run again.
  const grid = useMemo(() => {
    const { cells, ...rest } = createHeatmapGrid(today, weekStart)
    return {
      ...rest,
      firstDay: cells[0]?.day ?? today,
      cells,
      // Screen readers expect a grid to be made of rows.
      rows: ROWS.map((row) => cells.filter((cell) => cell.row === row)),
    }
  }, [today, weekStart])

  // The heatmap is one Tab stop: exactly one cell can be reached with Tab, and
  // the arrow keys change which. It starts on today, and goes back there if the
  // last focused day has since moved out of the range.
  const tabStop =
    lastFocusedDay !== null && lastFocusedDay >= grid.firstDay
      ? lastFocusedDay
      : today
  const tabStopCell = grid.cells.find((cell) => cell.day === tabStop)

  // On a narrow screen the heatmap scrolls sideways. Start at the right, where
  // today is. A layout effect runs before the browser paints, so it never
  // flashes the wrong end first.
  useLayoutEffect(() => {
    const element = scroller.current
    if (element) element.scrollLeft = element.scrollWidth
  }, [today])

  function handleKeyDown(event: KeyboardEvent<SVGSVGElement>) {
    const day = findDay(event.target)
    if (!day) return

    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault() // Space would also scroll the page.
      // Holding the key down repeats it, which would flicker on and off.
      if (!event.repeat) onToggle(day, positions.has(day))
      return
    }

    const newDay = findDayToFocus(event.key, day)
    if (!newDay) return
    event.preventDefault()
    // Nothing matches a day outside the range, so focus stays where it is.
    event.currentTarget
      .querySelector<SVGElement>(`[data-day="${newDay}"]`)
      ?.focus()
  }

  function findDayToFocus(key: string, day: CalendarDay) {
    if (key === 'Home') return grid.firstDay
    if (key === 'End') return today
    const amount = daysToMove[key]
    return amount === undefined ? undefined : addCalendarDays(day, amount)
  }

  return (
    <div>
      <div className={styles.frame}>
        {/* The weekdays stay put while the rest scrolls. */}
        <svg
          className={styles.labels}
          width={WEEKDAY_LABEL_WIDTH}
          height={HEIGHT}
          aria-hidden="true"
        >
          {grid.weekdayLabels.map(({ text, row }) => (
            <text key={text} x={0} y={toY(row) + CELL_SIZE - 2}>
              {text}
            </text>
          ))}
        </svg>
        {/* tabIndex -1: some browsers make any scrolling area a Tab stop. */}
        <div ref={scroller} className={styles.scroller} tabIndex={-1}>
          {/* One set of handlers for the whole grid. Events rise from the cell
              they happened on, and findDay() works out which one that was. */}
          <svg
            role="grid"
            aria-labelledby={labelledBy}
            aria-multiselectable="true"
            aria-colcount={grid.columnCount}
            className={styles.grid}
            data-status={status}
            width={toX(grid.columnCount)}
            height={HEIGHT}
            onClick={(event) => {
              const day = findDay(event.target)
              if (day) onToggle(day, positions.has(day))
            }}
            onKeyDown={handleKeyDown}
            onFocus={(event) => {
              const day = findDay(event.target)
              if (day) setLastFocusedDay(day)
              setDescribedDay(day)
            }}
            onBlur={() => setDescribedDay(null)}
            onPointerOver={(event) => setDescribedDay(findDay(event.target))}
            onPointerLeave={() => setDescribedDay(null)}
          >
            <g className={styles.labels} aria-hidden="true">
              {grid.monthLabels.map(({ text, column }) => (
                <text key={column} x={toX(column)} y={12}>
                  {text}
                </text>
              ))}
            </g>
            {grid.rows.map((cells, row) => (
              <g key={row} role="row">
                {cells.map(({ day, column }) => (
                  <HeatmapCell
                    key={day}
                    day={day}
                    column={column}
                    row={row}
                    shade={dayShade(positions, day)}
                    isToday={day === today}
                    isTabStop={day === tabStop}
                  />
                ))}
              </g>
            ))}
            {/* A separate ring, with a gap, shows up on light and dark cells
                alike. CSS shows it only while a cell has keyboard focus. */}
            {tabStopCell && (
              <rect
                className={styles.focusRing}
                x={toX(tabStopCell.column) - 2}
                y={toY(tabStopCell.row) - 2}
                width={CELL_SIZE + 4}
                height={CELL_SIZE + 4}
                rx={4}
              />
            )}
          </svg>
        </div>
      </div>
      {/* Hidden from screen readers, which already read each cell's name. */}
      <p className={styles.description} aria-hidden="true">
        {describedDay
          ? describeDay(describedDay, positions.get(describedDay), unit)
          : 'Select a day to mark or unmark it.'}
      </p>
    </div>
  )
}

interface HeatmapCellProps {
  day: CalendarDay
  column: number
  row: number
  shade: ShadeLevel
  isToday: boolean
  isTabStop: boolean
}

// memo() skips a cell whose props are all the same as last time. That works
// because every prop is a simple value. An object or a new function would count
// as different on every render, and all 365 cells would be drawn again.
const HeatmapCell = memo(function HeatmapCell({
  day,
  column,
  row,
  shade,
  isToday,
  isTabStop,
}: HeatmapCellProps) {
  const isDone = shade > 0

  return (
    <rect
      role="gridcell"
      aria-label={`${formatDay(day)}, ${isDone ? '1 completion' : '0 completions'}`}
      aria-selected={isDone}
      aria-colindex={column + 1}
      tabIndex={isTabStop ? 0 : -1}
      className="day"
      data-day={day}
      data-shade={shade}
      data-today={isToday || undefined}
      x={toX(column)}
      y={toY(row)}
      width={CELL_SIZE}
      height={CELL_SIZE}
      rx={2.5}
    />
  )
})

/** Finds which day an event happened on, or null if it wasn't on a cell. */
function findDay(target: EventTarget): CalendarDay | null {
  if (!(target instanceof Element)) return null
  return target.getAttribute('data-day') as CalendarDay | null
}

function describeDay(
  day: CalendarDay,
  position: number | undefined,
  unit: Streaks['unit'],
): string {
  return position === undefined
    ? `${formatDay(day)}: not done`
    : `${formatDay(day)}: done, ${describePosition(position, unit).toLowerCase()}`
}
