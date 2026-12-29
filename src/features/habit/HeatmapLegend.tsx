import type { ShadeLevel, Streaks } from '../../domain/streaks.ts'
import styles from './habit.module.css'

type Unit = Streaks['unit']

const shades: { shade: ShadeLevel; text: Record<Unit, string> }[] = [
  { shade: 0, text: { day: 'Not done', week: 'Not done' } },
  { shade: 1, text: { day: 'Day 1', week: 'Week 1, or goal missed' } },
  { shade: 2, text: { day: 'Days 2 to 3', week: 'Weeks 2 to 3' } },
  { shade: 3, text: { day: 'Days 4 to 6', week: 'Weeks 4 to 6' } },
  { shade: 4, text: { day: 'Day 7 onward', week: 'Week 7 onward' } },
]

/** Explains the shades: a day stands out more the further it is into a streak. */
export function HeatmapLegend({ unit }: { unit: Unit }) {
  return (
    <ul className={styles.legend} aria-label={`Shades, by ${unit} of the streak`}>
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
          {text[unit]}
        </li>
      ))}
    </ul>
  )
}
