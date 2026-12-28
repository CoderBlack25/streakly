import {
  useId,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type SubmitEvent,
} from 'react'
import styles from './overview.module.css'

const MAX_NAME_LENGTH = 60

interface HabitNameFormProps {
  label: string
  submitLabel: string
  initialName?: string
  /** Puts the cursor in the field when the form appears. */
  autoFocus?: boolean
  /** Saves the name. If it rejects, the form stays open and says why. */
  onSave: (name: string) => Promise<void>
  onCancel?: () => void
  /** Extra buttons, shown after the main one. */
  children?: ReactNode
}

/** Used both to add a habit and to rename one. */
export function HabitNameForm({
  label,
  submitLabel,
  initialName = '',
  autoFocus = false,
  onSave,
  onCancel,
  children,
}: HabitNameFormProps) {
  const [name, setName] = useState(initialName)
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  // Unique ids, because this form can be on the page more than once.
  const inputId = useId()
  const errorId = useId()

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
      await onSave(trimmedName)
      setName(initialName)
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
    if (event.key === 'Escape') onCancel?.()
  }

  return (
    <form
      className={styles.form}
      onSubmit={(event) => void handleSubmit(event)}
      onKeyDown={handleKeyDown}
    >
      <label htmlFor={inputId}>{label}</label>
      <div className={styles.fields}>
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
          autoFocus={autoFocus}
          aria-invalid={error !== null}
          aria-describedby={error === null ? undefined : errorId}
        />
        <button type="submit" className="button button-primary">
          {submitLabel}
        </button>
        {children}
      </div>
      {error !== null && (
        <p id={errorId} role="alert" className={styles.fieldError}>
          {error}
        </p>
      )}
    </form>
  )
}
