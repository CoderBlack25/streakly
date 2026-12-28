import type { HabitsState } from '../state/habitsReducer.ts'
import styles from './PageStatus.module.css'

interface LoadStatusProps {
  /** Any state except "ready", when there are habits to show instead. */
  state: Exclude<HabitsState, { status: 'ready' }>
  onRetry: () => void
}

export function LoadStatus({ state, onRetry }: LoadStatusProps) {
  if (state.status === 'loading') {
    return <p className={styles.message}>Loading your habits…</p>
  }

  return (
    <div className={styles.message}>
      <p role="alert">{state.message}</p>
      <button type="button" className="button button-primary" onClick={onRetry}>
        Try again
      </button>
    </div>
  )
}

/** Says why the last change wasn't saved. Shows nothing if there is no error. */
export function SaveError({ message }: { message: string | null }) {
  if (message === null) return null

  return (
    <p role="alert" className={styles.saveError}>
      {message}
    </p>
  )
}
