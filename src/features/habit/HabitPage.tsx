import { useCallback, useId, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { WarningIcon } from '../../components/icons.tsx'
import { LoadStatus, SaveError } from '../../components/PageStatus.tsx'
import { TodayToggle } from '../../components/TodayToggle.tsx'
import { usePageTitle } from '../../components/usePageTitle.ts'
import { formatDay, type CalendarDay } from '../../domain/calendarDay.ts'
import type { Habit } from '../../domain/habit.ts'
import { calculateHabitStreaks } from '../../domain/habitStreaks.ts'
import type { Streaks } from '../../domain/streaks.ts'
import { countUnits, describeWeek } from '../../domain/streakText.ts'
import { useHabits, type HabitsActions } from '../../state/useHabits.ts'
import { useSettings } from '../../state/useSettings.ts'
import { NotFoundPage } from '../NotFoundPage.tsx'
import styles from './habit.module.css'
import { Heatmap } from './Heatmap.tsx'
import { HeatmapLegend } from './HeatmapLegend.tsx'
import { HistoryList } from './HistoryList.tsx'
import { MarkDayForm } from './MarkDayForm.tsx'

const NO_DAYS: ReadonlySet<CalendarDay> = new Set()

/** Finds the habit named in the address, such as /habits/123. */
export function HabitPage({ today }: { today: CalendarDay }) {
  const { habitId } = useParams()
  const state = useHabits((store) => store.state)
  const actions = useHabits((store) => store.actions)

  if (state.status !== 'ready') {
    return (
      <main className="page">
        <LoadStatus state={state} onRetry={actions.retryLoading} />
      </main>
    )
  }

  const habit = state.habits.find(({ id }) => id === habitId)
  if (!habit) return <NotFoundPage />

  return (
    <HabitDetails
      habit={habit}
      completedDays={state.completedDays.get(habit.id) ?? NO_DAYS}
      error={state.error}
      today={today}
      actions={actions}
    />
  )
}

interface HabitDetailsProps {
  habit: Habit
  completedDays: ReadonlySet<CalendarDay>
  error: string | null
  today: CalendarDay
  actions: HabitsActions
}

function HabitDetails({
  habit,
  completedDays,
  error,
  today,
  actions,
}: HabitDetailsProps) {
  usePageTitle(habit.name)
  const weekStart = useSettings((settings) => settings.weekStart)
  const heatmapHeadingId = useId()
  const [lastToggledDay, setLastToggledDay] = useState<CalendarDay | null>(null)

  // The streak, the heatmap and the history all read this one result, so they
  // always change together, in the same render.
  const streaks = useMemo(
    () =>
      calculateHabitStreaks(habit.daysPerWeek, completedDays, today, weekStart),
    [habit.daysPerWeek, completedDays, today, weekStart],
  )

  const toggleDay = useCallback(
    (day: CalendarDay, wasDone: boolean) => {
      actions.toggleDay(habit.id, day, wasDone)
      setLastToggledDay(day)
    },
    [actions, habit.id],
  )

  return (
    <main className="page">
      <nav>
        <Link to="/">All habits</Link>
      </nav>
      {/* tabIndex -1 lets usePageChange() move focus here. */}
      <h1 className={styles.title} tabIndex={-1}>
        {habit.name}
      </h1>
      <SaveError message={error} />
      {habit.archived && (
        <div className={styles.archived}>
          <p>This habit is archived.</p>
          <button
            type="button"
            className="button"
            onClick={() => void actions.setArchived(habit, false)}
          >
            Restore
          </button>
        </div>
      )}

      <section className={styles.streaks} aria-label="Streaks">
        <p className={styles.current}>
          <strong>{streaks.current}</strong> <span>{streaks.unit} streak</span>
        </p>
        <div className={styles.today}>
          <TodayToggle
            habitName={habit.name}
            isDone={streaks.isDoneToday}
            onToggle={() => toggleDay(today, streaks.isDoneToday)}
          />
          <p data-status={streaks.status}>
            {streaks.status === 'atRisk' && <WarningIcon />}
            <span>{describeStatus(streaks)}</span>
          </p>
        </div>
        <p className={styles.longest}>
          Longest: {countUnits(streaks.longest, streaks.unit)}
        </p>
      </section>

      <section className={styles.section}>
        <h2 id={heatmapHeadingId}>Last 12 months</h2>
        <Heatmap
          labelledBy={heatmapHeadingId}
          streaks={streaks}
          today={today}
          weekStart={weekStart}
          onToggle={toggleDay}
        />
        <HeatmapLegend unit={streaks.unit} />
      </section>

      <MarkDayForm
        positions={streaks.positions}
        today={today}
        onToggle={toggleDay}
      />
      <HistoryList streaks={streaks} onToggle={toggleDay} />
      {/* A screen reader reads this out whenever its text changes. The text comes
          from the current streaks, so if saving fails it corrects itself. */}
      <p role="status" className="visually-hidden">
        {lastToggledDay && describeChange(lastToggledDay, streaks)}
      </p>
    </main>
  )
}

function describeChange(
  day: CalendarDay,
  { positions, current, unit, thisWeek }: Streaks,
): string {
  const change = positions.has(day) ? 'marked as done' : 'unmarked'
  const progress = thisWeek ? ` ${describeWeek(thisWeek)}.` : ''
  return `${formatDay(day)} ${change}.${progress} Current streak: ${countUnits(current, unit)}.`
}

function describeStatus({ status, current, thisWeek }: Streaks): string {
  if (thisWeek) {
    const progress = describeWeek(thisWeek)
    return status === 'atRisk'
      ? `At risk. ${progress}, and every day left is needed.`
      : `${progress}.`
  }

  switch (status) {
    case 'safe':
      return 'Done today.'
    case 'atRisk':
      return `At risk. Mark today to make it ${current + 1}.`
    case 'none':
      return 'Not done today. Mark today to start a streak.'
  }
}
