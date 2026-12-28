import { memo, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { CheckIcon, WarningIcon } from '../../components/icons.tsx'
import type { CalendarDay } from '../../domain/calendarDay.ts'
import type { Habit } from '../../domain/habit.ts'
import { calculateStreaks, type StreakStatus } from '../../domain/streaks.ts'
import type { HabitsActions } from '../../state/HabitsContext.ts'
import { HabitNameForm } from './HabitNameForm.tsx'
import styles from './overview.module.css'
import { RecentDays } from './RecentDays.tsx'

const statusText: Record<StreakStatus, string> = {
  safe: 'Done today',
  atRisk: 'At risk: not done today',
  none: 'Not done today',
}

interface HabitRowProps {
  habit: Habit
  completedDays: ReadonlySet<CalendarDay>
  today: CalendarDay
  actions: HabitsActions
  onArchived: (habit: Habit) => void
}

// memo() skips a row whose props are all the same as last time, so toggling one
// habit doesn't re-render the others.
export const HabitRow = memo(function HabitRow({
  habit,
  completedDays,
  today,
  actions,
  onArchived,
}: HabitRowProps) {
  const [isEditing, setIsEditing] = useState(false)
  const editButton = useRef<HTMLButtonElement>(null)
  // Worked out from the completions every time they change, and never stored.
  const streaks = useMemo(
    () => calculateStreaks(completedDays, today),
    [completedDays, today],
  )
  const isDone = streaks.status === 'safe'

  function closeEditor() {
    // React normally updates the page a moment later. flushSync makes it happen
    // now, so the Edit button exists again before we move focus to it.
    flushSync(() => setIsEditing(false))
    editButton.current?.focus()
  }

  async function rename(name: string) {
    await actions.saveHabit({ ...habit, name })
    closeEditor()
  }

  async function archive() {
    const isArchived = await actions.setArchived(habit, true)
    if (isArchived) onArchived(habit)
  }

  if (isEditing) {
    return (
      <li className={styles.editingRow}>
        <HabitNameForm
          label="Habit name"
          submitLabel="Save"
          initialName={habit.name}
          autoFocus
          onSave={rename}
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
        </HabitNameForm>
      </li>
    )
  }

  return (
    <li className={styles.row}>
      {/* A real button already responds to Space, Enter and touch.
          aria-pressed makes a screen reader say whether it is on. */}
      <button
        type="button"
        className={styles.toggle}
        data-habit-toggle
        aria-pressed={isDone}
        aria-label={`Mark ${habit.name} as done today`}
        onClick={() => actions.toggleDay(habit.id, today, isDone)}
      >
        {isDone && <CheckIcon />}
      </button>
      <div className={styles.text}>
        <h2 className={styles.name}>{habit.name}</h2>
        <p className={styles.status} data-status={streaks.status}>
          {streaks.status === 'atRisk' && <WarningIcon />}
          <span>{statusText[streaks.status]}</span>
        </p>
      </div>
      <div className={styles.recentDays}>
        <RecentDays positions={streaks.positions} today={today} />
      </div>
      <p className={styles.streak}>
        <strong>{streaks.current}</strong>{' '}
        <span>{streaks.current === 1 ? 'day' : 'days'}</span>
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
