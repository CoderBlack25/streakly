import { useId } from 'react'
import type { WeekStart } from '../../domain/heatmapGrid.ts'
import styles from './habit.module.css'

const options: { value: WeekStart; text: string }[] = [
  { value: 'monday', text: 'Monday' },
  { value: 'sunday', text: 'Sunday' },
]

interface WeekStartSettingProps {
  value: WeekStart
  onChange: (weekStart: WeekStart) => void
}

export function WeekStartSetting({ value, onChange }: WeekStartSettingProps) {
  // Radio buttons with the same name form one group.
  const name = useId()

  return (
    <fieldset className={styles.weekStart}>
      <legend>Weeks start on</legend>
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
    </fieldset>
  )
}
