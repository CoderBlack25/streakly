import { CheckIcon } from './icons.tsx'
import styles from './TodayToggle.module.css'

interface TodayToggleProps {
  habitName: string
  isDone: boolean
  onToggle: () => void
}

/**
 * The large square button that marks a habit for today.
 *
 * A real button already responds to Space, Enter and touch, and aria-pressed
 * makes a screen reader say whether it is on.
 */
export function TodayToggle({ habitName, isDone, onToggle }: TodayToggleProps) {
  return (
    <button
      type="button"
      className={styles.toggle}
      // The overview uses this to move between habits with the arrow keys.
      data-habit-toggle
      aria-pressed={isDone}
      aria-label={`Mark ${habitName} as done today`}
      onClick={onToggle}
    >
      {isDone && <CheckIcon />}
    </button>
  )
}
