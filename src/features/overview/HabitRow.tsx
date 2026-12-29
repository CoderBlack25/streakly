import { memo, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link } from 'react-router'
import { WarningIcon } from '../../components/icons.tsx'
import { TodayToggle } from '../../components/TodayToggle.tsx'
import type { CalendarDay } from '../../domain/calendarDay.ts'
import type { Habit } from '../../domain/habit.ts'
import { calculateHabitStreaks } from '../../domain/habitStreaks.ts'
import type { WeekStart } from '../../domain/heatmapGrid.ts'
import type { Streaks, StreakStatus } from '../../domain/streaks.ts'
import { describeWeek, unitFor } from '../../domain/streakText.ts'
import type { HabitsActions } from '../../state/useHabits.ts'
import { HabitForm, type HabitDetails } from './HabitForm.tsx'
import styles from './overview.module.css'
import { RecentDays } from './RecentDays.tsx'

const dailyStatusText: Record<StreakStatus, string> = {
  safe: 'Done today',
  atRisk: 'At risk: not done today',
  none: 'Not done today',
}

function describeStatus({ status, thisWeek }: Streaks): string {
  if (!thisWeek) return dailyStatusText[status]
  const progress = describeWeek(thisWeek)
  return status === 'atRisk' ? `At risk: ${progress}` : progress
}

interface HabitRowProps {
  habit: Habit
  completedDays: ReadonlySet<CalendarDay>
  today: CalendarDay
  weekStart: WeekStart
  actions: HabitsActions
  onArchived: (habit: Habit) => void
}

// memo() skips a row whose props are all the same as last time, so toggling one
// habit doesn't re-render the others.
export const HabitRow = memo(function HabitRow({
  habit,
  completedDays,
  today,
  weekStart,
  actions,
  onArchived,
}: HabitRowProps) {
  const [isEditing, setIsEditing] = useState(false)
  const editButton = useRef<HTMLButtonElement>(null)
  // Worked out from the completions every time they change, and never stored.
  const streaks = useMemo(
    () =>
      calculateHabitStreaks(habit.daysPerWeek, completedDays, today, weekStart),
    [habit.daysPerWeek, completedDays, today, weekStart],
  )

  function closeEditor() {
    // React normally updates the page a moment later. flushSync makes it happen
    // now, so the Edit button exists again before we move focus to it.
    flushSync(() => setIsEditing(false))
    editButton.current?.focus()
  }

  async function save(details: HabitDetails) {
    await actions.saveHabit({ ...habit, ...details })
    closeEditor()
  }

  async function archive() {
    const isArchived = await actions.setArchived(habit, true)
    if (isArchived) onArchived(habit)
  }

  if (isEditing) {
    return (
      <li className={styles.editingRow}>
        <HabitForm
          label="Habit name"
          submitLabel="Save"
          habit={habit}
          onSave={save}
          onCancel={closeEditor}
        >
          <button type="button" className="button" onClick={closeEditor}>
            Cancel
          </button>
          <button
            type="button"
            className="button"
            onClick={() => void archive()}
          >
            Archive
          </button>
        </HabitForm>
      </li>
    )
  }

  return (
    <li className={styles.row}>
      <TodayToggle
        habitName={habit.name}
        isDone={streaks.isDoneToday}
        onToggle={() =>
          actions.toggleDay(habit.id, today, streaks.isDoneToday)
        }
      />
      <div className={styles.text}>
        <h2 className={styles.name}>
          <Link to={`/habits/${habit.id}`}>{habit.name}</Link>
        </h2>
        <p className={styles.status} data-status={streaks.status}>
          {streaks.status === 'atRisk' && <WarningIcon />}
          <span>{describeStatus(streaks)}</span>
        </p>
      </div>
      <div className={styles.recentDays}>
        <RecentDays positions={streaks.positions} today={today} />
      </div>
      <p className={styles.streak}>
        <strong>{streaks.current}</strong>{' '}
        <span>{unitFor(streaks.current, streaks.unit)}</span>
      </p>
      <button
        type="button"
        ref={editButton}
        className={`button ${styles.edit}`}
        aria-label={`Edit ${habit.name}`}
        onClick={() => setIsEditing(true)}
      >
        Edit
      </button>
    </li>
  )
})
