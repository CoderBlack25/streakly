import {
  useId,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type SubmitEvent,
} from 'react'
import type { Habit, WeeklyGoal } from '../../domain/habit.ts'
import styles from './overview.module.css'

const MAX_NAME_LENGTH = 60

const weeklyGoals: readonly WeeklyGoal[] = [1, 2, 3, 4, 5, 6]

/** The parts of a habit that the user can fill in. */
export type HabitDetails = Pick<Habit, 'name' | 'daysPerWeek'>

interface HabitFormProps {
  label: string
  submitLabel: string
  /** The habit to edit. Leave it out to add a new one. */
  habit?: Habit
  /** Saves the details. If it rejects, the form stays open and says why. */
  onSave: (details: HabitDetails) => Promise<void>
  onCancel?: () => void
  /** Extra buttons, shown after the main one. */
  children?: ReactNode
}

/** Used both to add a habit and to edit one. */
export function HabitForm({
  label,
  submitLabel,
  habit,
  onSave,
  onCancel,
  children,
}: HabitFormProps) {
  const initialName = habit?.name ?? ''
  const initialGoal = habit?.daysPerWeek
  const [name, setName] = useState(initialName)
  // undefined means every day, as it does in the habit itself.
  const [goal, setGoal] = useState(initialGoal)
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  // Unique ids, because this form can be on the page more than once.
  const inputId = useId()
  const goalId = useId()
  const errorId = useId()

  const changesHistory = habit !== undefined && goal !== initialGoal

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    // Without this the browser would reload the page to send the form.
    event.preventDefault()
    // Ignore a second press of Enter while the first is still saving.
    if (isSaving) return

    const trimmedName = name.trim()
    if (trimmedName === '') {
      setError('Enter a name for the habit.')
      return
    }

    setIsSaving(true)
    try {
      await onSave({ name: trimmedName, daysPerWeek: goal })
      setName(initialName)
      setGoal(initialGoal)
      setError(null)
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : 'Something went wrong.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  function handleKeyDown(event: KeyboardEvent) {
    // In an open list of goals, Escape should close only the list.
    if (event.target instanceof HTMLSelectElement) return
    if (event.key === 'Escape') onCancel?.()
  }

  return (
    <form
      className={styles.form}
      onSubmit={(event) => void handleSubmit(event)}
      onKeyDown={handleKeyDown}
    >
      <div className={styles.fields}>
        <div className={styles.nameField}>
          <label htmlFor={inputId}>{label}</label>
          <input
            id={inputId}
            className={styles.input}
            value={name}
            onChange={(event) => {
              setName(event.target.value)
              setError(null)
            }}
            maxLength={MAX_NAME_LENGTH}
            autoComplete="off"
            // Editing opens this form in place of a row, so put the cursor in it.
            autoFocus={habit !== undefined}
            aria-invalid={error !== null}
            aria-describedby={error === null ? undefined : errorId}
          />
        </div>
        <div className={styles.goalField}>
          <label htmlFor={goalId}>Goal</label>
          <select
            id={goalId}
            className={styles.input}
            // A select only holds text, so every day needs a word of its own.
            value={goal ?? 'daily'}
            onChange={(event) => {
              const { value } = event.target
              // Nothing matches "daily", which leaves undefined.
              setGoal(weeklyGoals.find((days) => String(days) === value))
            }}
          >
            <option value="daily">Every day</option>
            {weeklyGoals.map((days) => (
              <option key={days} value={days}>
                {days === 1 ? '1 day a week' : `${days} days a week`}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="button button-primary">
          {submitLabel}
        </button>
        {children}
      </div>
      {/* Always on the page, because screen readers only read out changes inside
          an element they already know about. */}
      <p className={styles.hint} aria-live="polite">
        {changesHistory && 'This recalculates past streaks too.'}
      </p>
      {error !== null && (
        <p id={errorId} role="alert" className={styles.fieldError}>
          {error}
        </p>
      )}
    </form>
  )
}
