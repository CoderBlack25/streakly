import { useId } from 'react'
import styles from './RadioGroup.module.css'

interface RadioGroupProps<Value extends string> {
  legend: string
  /** Explains the choice, under the answers. */
  hint?: string
  options: readonly { value: Value; text: string }[]
  value: Value
  onChange: (value: Value) => void
}

/**
 * A question with a few answers, all in view.
 *
 * <Value> stands for whichever type the options use, such as Theme. It lets
 * TypeScript check that value and onChange match the options.
 */
export function RadioGroup<Value extends string>({
  legend,
  hint,
  options,
  value,
  onChange,
}: RadioGroupProps<Value>) {
  // Radio buttons with the same name form one group.
  const name = useId()
  const hintId = useId()

  return (
    <fieldset
      className={styles.group}
      aria-describedby={hint === undefined ? undefined : hintId}
    >
      <legend>{legend}</legend>
      <div className={styles.options}>
        {options.map((option) => (
          <label key={option.value}>
            <input
              type="radio"
              name={name}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            />
            {option.text}
          </label>
        ))}
      </div>
      {hint !== undefined && (
        <p id={hintId} className={styles.hint}>
          {hint}
        </p>
      )}
    </fieldset>
  )
}
