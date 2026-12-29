import { Link } from 'react-router'
import { RadioGroup } from '../../components/RadioGroup.tsx'
import { usePageTitle } from '../../components/usePageTitle.ts'
import type { CalendarDay } from '../../domain/calendarDay.ts'
import type { WeekStart } from '../../domain/heatmapGrid.ts'
import { useSettings, type Theme } from '../../state/useSettings.ts'
import { ExportHabits } from './ExportHabits.tsx'
import styles from './settings.module.css'

const themes: { value: Theme; text: string }[] = [
  { value: 'device', text: 'Match my device' },
  { value: 'light', text: 'Light' },
  { value: 'dark', text: 'Dark' },
]

const weekStarts: { value: WeekStart; text: string }[] = [
  { value: 'monday', text: 'Monday' },
  { value: 'sunday', text: 'Sunday' },
]

export function SettingsPage({ today }: { today: CalendarDay }) {
  usePageTitle('Settings')
  const { theme, setTheme, weekStart, setWeekStart } = useSettings()

  return (
    <main className={`page ${styles.settings}`}>
      <nav>
        <Link to="/">All habits</Link>
      </nav>
      {/* tabIndex -1 lets usePageChange() move focus here. */}
      <h1 className={styles.title} tabIndex={-1}>
        Settings
      </h1>
      <div className={styles.section}>
        <RadioGroup
          legend="Theme"
          options={themes}
          value={theme}
          onChange={setTheme}
        />
      </div>
      <div className={styles.section}>
        <RadioGroup
          legend="Weeks start on"
          hint="Also decides which days count together for weekly goals."
          options={weekStarts}
          value={weekStart}
          onChange={setWeekStart}
        />
      </div>
      <div className={styles.section}>
        <ExportHabits today={today} />
      </div>
    </main>
  )
}
