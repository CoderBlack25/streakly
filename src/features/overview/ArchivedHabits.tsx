import { Link } from 'react-router'
import type { Habit } from '../../domain/habit.ts'
import styles from './overview.module.css'

interface ArchivedHabitsProps {
  habits: readonly Habit[]
  onRestore: (habit: Habit) => void
}

export function ArchivedHabits({ habits, onRestore }: ArchivedHabitsProps) {
  if (habits.length === 0) return null

  // <details> opens and closes by itself, with the keyboard too.
  return (
    <details className={styles.archived}>
      <summary>Archived habits ({habits.length})</summary>
      <ul className={styles.list}>
        {habits.map((habit) => (
          <li key={habit.id} className={styles.archivedRow}>
            <span className={styles.name}>
              <Link to={`/habits/${habit.id}`}>{habit.name}</Link>
            </span>
            <button
              type="button"
              className="button"
              aria-label={`Restore ${habit.name}`}
              onClick={() => onRestore(habit)}
            >
              Restore
            </button>
          </li>
        ))}
      </ul>
    </details>
  )
}
