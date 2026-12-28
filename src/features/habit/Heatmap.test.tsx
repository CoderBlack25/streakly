import { fireEvent, render, screen } from '@testing-library/react'
import { useMemo, useState } from 'react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import {
  addCalendarDays,
  formatDay,
  type CalendarDay,
} from '../../domain/calendarDay.ts'
import { createHeatmapGrid, type WeekStart } from '../../domain/heatmapGrid.ts'
import { calculateStreaks } from '../../domain/streaks.ts'
import { Heatmap } from './Heatmap.tsx'

// "spy" keeps the real functions but records each time they are called.
vi.mock('../../domain/calendarDay.ts', { spy: true })
vi.mock('../../domain/heatmapGrid.ts', { spy: true })

const today = '2026-12-28'

function TestHeatmap({ done }: { done: readonly CalendarDay[] }) {
  const [days, setDays] = useState<ReadonlySet<CalendarDay>>(new Set(done))
  const [weekStart, setWeekStart] = useState<WeekStart>('monday')
  const streaks = useMemo(() => calculateStreaks(days, today), [days])

  return (
    <>
      <h2 id="heading">Heatmap</h2>
      <button onClick={() => setWeekStart('sunday')}>Start on Sunday</button>
      <Heatmap
        labelledBy="heading"
        streaks={streaks}
        today={today}
        weekStart={weekStart}
        onToggle={(day, wasDone) => {
          const changed = new Set(days)
          if (wasDone) changed.delete(day)
          else changed.add(day)
          setDays(changed)
        }}
      />
    </>
  )
}

/**
 * The days whose cells have rendered since the last reset, oldest first.
 *
 * Every cell writes its date out for its name each time it renders, so the
 * calls to formatDay() show which ones did. The description under the heatmap
 * uses it too, but only for the day being pointed at or in focus.
 */
const renderedDays = () =>
  [...new Set(vi.mocked(formatDay).mock.calls.map(([day]) => day))].sort()

const getCell = (day: CalendarDay) => {
  const cell = document.querySelector<SVGElement>(`[data-day="${day}"]`)
  if (!cell) throw new Error(`No cell for ${day}`)
  return cell
}

/** The given number of days in a row, starting on the first one. */
const run = (length: number, firstDay: CalendarDay) =>
  Array.from({ length }, (_, index) => addCalendarDays(firstDay, index))

function renderHeatmap(done: readonly CalendarDay[] = []) {
  render(<TestHeatmap done={done} />)
  // Every cell renders the first time. Only what follows matters here.
  expect(renderedDays()).toHaveLength(365)
  vi.mocked(formatDay).mockClear()
}

beforeEach(() => {
  vi.mocked(formatDay).mockClear()
  vi.mocked(createHeatmapGrid).mockClear()
})

describe('which cells render again', () => {
  test('toggling a day on its own renders only that cell', () => {
    renderHeatmap()

    fireEvent.click(getCell('2026-06-10'))

    expect(renderedDays()).toEqual(['2026-06-10'])
  })

  test('joining two runs renders only the cells whose shade changes', () => {
    renderHeatmap([...run(3, '2026-06-01'), ...run(10, '2026-06-05')])

    fireEvent.click(getCell('2026-06-04'))

    // The gap, and days 1 to 6 of the later run. Its days 7 to 10 already had
    // the darkest shade, and the earlier run hasn't changed.
    expect(renderedDays()).toEqual(run(7, '2026-06-04'))
  })

  test('moving focus renders only the cells it leaves and reaches', () => {
    renderHeatmap()

    fireEvent.focus(getCell(today))
    vi.mocked(formatDay).mockClear()
    fireEvent.keyDown(getCell(today), { key: 'ArrowUp' })

    expect(getCell('2026-12-27')).toHaveFocus()
    expect(renderedDays()).toEqual(['2026-12-27', '2026-12-28'])
  })

  test('pointing at a day renders no cells, only its description', () => {
    renderHeatmap()

    fireEvent.pointerOver(getCell('2026-06-10'))

    expect(
      screen.getByText('Wednesday 10 June 2026: not done'),
    ).toBeInTheDocument()
    expect(formatDay).toHaveBeenCalledExactlyOnceWith('2026-06-10')
  })
})

test('the date grid is worked out again only when the week start changes', () => {
  renderHeatmap()
  fireEvent.click(getCell('2026-06-10'))
  fireEvent.pointerOver(getCell('2026-06-11'))
  fireEvent.focus(getCell('2026-06-12'))
  expect(createHeatmapGrid).toHaveBeenCalledOnce()

  fireEvent.click(screen.getByRole('button', { name: 'Start on Sunday' }))
  expect(createHeatmapGrid).toHaveBeenCalledTimes(2)
})
