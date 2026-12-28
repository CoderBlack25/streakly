import type { ShadeLevel } from '../../domain/streaks.ts'
import styles from './habit.module.css'

const shades: { shade: ShadeLevel; text: string }[] = [
  { shade: 0, text: 'Not done' },
  { shade: 1, text: 'Day 1' },
  { shade: 2, text: 'Days 2 to 3' },
  { shade: 3, text: 'Days 4 to 6' },
  { shade: 4, text: 'Day 7 onward' },
]

/** Explains the shades: a day gets darker the further it is into a streak. */
export function HeatmapLegend() {
  return (
    <ul className={styles.legend} aria-label="Shades, by day of the streak">
      {shades.map(({ shade, text }) => (
        <li key={shade}>
          <svg width="14" height="14" aria-hidden="true">
            <rect
              className="day"
              data-shade={shade}
              x={1}
              y={1}
              width={12}
              height={12}
              rx={2.5}
            />
          </svg>
          {text}
        </li>
      ))}
    </ul>
  )
}
