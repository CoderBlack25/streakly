import { useState } from 'react'
import { LoadStatus } from '../../components/PageStatus.tsx'
import type { CalendarDay } from '../../domain/calendarDay.ts'
import { createHabitsCsv } from '../../domain/habitsCsv.ts'
import { useHabits, type ReadyState } from '../../state/useHabits.ts'
import { downloadFile } from './downloadFile.ts'
import styles from './settings.module.css'

/** Lets the user keep a copy of their history. */
export function ExportHabits({ today }: { today: CalendarDay }) {
  const state = useHabits((store) => store.state)
  const { retryLoading } = useHabits((store) => store.actions)

  return (
    <section>
      <h2 className={styles.heading}>Export</h2>
      {state.status !== 'ready' ? (
        <LoadStatus state={state} onRetry={retryLoading} />
      ) : state.habits.length === 0 ? (
        <p className={styles.muted}>There is nothing to export yet.</p>
      ) : (
        <DownloadButton state={state} today={today} />
      )}
    </section>
  )
}

interface DownloadButtonProps {
  state: ReadyState
  today: CalendarDay
}

function DownloadButton({ state, today }: DownloadButtonProps) {
  const [downloaded, setDownloaded] = useState<string | null>(null)
  const [hasFailed, setHasFailed] = useState(false)

  function handleClick() {
    const name = `streakly-${today}.csv`
    try {
      downloadFile(
        name,
        createHabitsCsv(state.habits, state.completedDays),
        'text/csv;charset=utf-8',
      )
      setDownloaded(name)
      setHasFailed(false)
    } catch {
      setDownloaded(null)
      setHasFailed(true)
    }
  }

  return (
    <>
      <p className={styles.muted}>
        Every habit and completed day, including archived habits, in a file that
        opens in Excel or Google Sheets.
      </p>
      <button type="button" className="button" onClick={handleClick}>
        Download CSV
      </button>
      {/* Always on the page, because screen readers only read out changes inside
          an element they already know about. */}
      <p role="status" className={styles.muted}>
        {downloaded !== null && `Downloaded ${downloaded}.`}
      </p>
      {hasFailed && (
        <p role="alert" className={styles.error}>
          The file couldn’t be created. Try again.
        </p>
      )}
    </>
  )
}
