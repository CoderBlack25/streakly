import { format, parseISO } from 'date-fns'
import { useCallback, useRef, useState, type KeyboardEvent } from 'react'
import { Link } from 'react-router'
import logo from '../../assets/streakly-wordmark.png'
import { LoadStatus, SaveError } from '../../components/PageStatus.tsx'
import { APP_NAME, usePageTitle } from '../../components/usePageTitle.ts'
import type { CalendarDay } from '../../domain/calendarDay.ts'
import type { Habit } from '../../domain/habit.ts'
import { useHabits } from '../../state/useHabits.ts'
import { useSettings } from '../../state/useSettings.ts'
import { requestPersistentStorage } from '../../storage/persistentStorage.ts'
import { ArchivedHabits } from './ArchivedHabits.tsx'
import { HabitForm, type HabitDetails } from './HabitForm.tsx'
import { HabitRow } from './HabitRow.tsx'
import styles from './overview.module.css'

// One shared empty set. A new one on every render would look like a change and
// make memoized rows render again.
const NO_DAYS: ReadonlySet<CalendarDay> = new Set()

interface OverviewPageProps {
  today: CalendarDay
}

export function OverviewPage({ today }: OverviewPageProps) {
  usePageTitle()
  const state = useHabits((store) => store.state)
  const actions = useHabits((store) => store.actions)
  const weekStart = useSettings((settings) => settings.weekStart)
  const heading = useRef<HTMLHeadingElement>(null)
  // Read out by screen readers when something changes that they'd miss.
  const [announcement, setAnnouncement] = useState('')

  // Archiving or restoring removes the button that was just pressed. Moving
  // focus to the heading stops a keyboard user being sent back to the top.
  const announceMove = useCallback((message: string) => {
    setAnnouncement(message)
    heading.current?.focus()
  }, [])

  const handleArchived = useCallback(
    (habit: Habit) => announceMove(`Archived ${habit.name}`),
    [announceMove],
  )

  async function handleRestore(habit: Habit) {
    const isRestored = await actions.setArchived(habit, false)
    if (isRestored) announceMove(`Restored ${habit.name}`)
  }

  async function handleAdd(details: HabitDetails, isFirstHabit: boolean) {
    await actions.saveHabit({
      id: crypto.randomUUID(),
      ...details,
      createdOn: today,
      archived: false,
    })
    setAnnouncement(`Added ${details.name}`)
    // Some browsers ask the user about this, so wait until there is something
    // worth protecting, and ask only once.
    if (isFirstHabit) void requestPersistentStorage()
  }

  function renderContent() {
    if (state.status !== 'ready') {
      return <LoadStatus state={state} onRetry={actions.retryLoading} />
    }

    const { habits, completedDays, error } = state
    const activeHabits = habits.filter((habit) => !habit.archived)
    const archivedHabits = habits.filter((habit) => habit.archived)

    return (
      <>
        <SaveError message={error} />
        {activeHabits.length === 0 ? (
          <p className={styles.empty}>
            No habits yet. Add one thing you want to do regularly.
          </p>
        ) : (
          <ul className={styles.list} onKeyDown={moveBetweenToggles}>
            {activeHabits.map((habit) => (
              <HabitRow
                key={habit.id}
                habit={habit}
                completedDays={completedDays.get(habit.id) ?? NO_DAYS}
                today={today}
                weekStart={weekStart}
                actions={actions}
                onArchived={handleArchived}
              />
            ))}
          </ul>
        )}
        <HabitForm
          label="New habit"
          submitLabel="Add habit"
          onSave={(details) => handleAdd(details, habits.length === 0)}
        />
        <ArchivedHabits
          habits={archivedHabits}
          onRestore={(habit) => void handleRestore(habit)}
        />
      </>
    )
  }

  return (
    <main className={`page ${styles.overview}`}>
      {/* The real size of the image. It tells the browser the logo's shape, so
          the page doesn't jump when it loads. CSS sets the size on screen. */}
      <img
        className={styles.logo}
        src={logo}
        alt={APP_NAME}
        width={600}
        height={189}
      />
      <header className={styles.header}>
        {/* tabIndex -1 lets code move focus here without adding a Tab stop. */}
        <h1 ref={heading} tabIndex={-1}>
          Today
        </h1>
        <p>{format(parseISO(today), 'EEEE d MMMM')}</p>
      </header>
      {renderContent()}
      {/* At the end, so that the first press of Tab still reaches a habit. */}
      <footer className={styles.footer}>
        <Link to="/settings">Settings</Link>
      </footer>
      <p role="status" className="visually-hidden">
        {announcement}
      </p>
    </main>
  )
}

/** Lets the Up and Down arrows jump from one habit's toggle to the next. */
function moveBetweenToggles(event: KeyboardEvent<HTMLUListElement>) {
  if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return

  const toggles = [
    ...event.currentTarget.querySelectorAll<HTMLElement>('[data-habit-toggle]'),
  ]
  const current = toggles.findIndex(
    (toggle) => toggle === document.activeElement,
  )
  // Focus is on something else in the list, such as a name being edited.
  if (current === -1) return

  // Stop the page from scrolling as well.
  event.preventDefault()
  const next = event.key === 'ArrowDown' ? current + 1 : current - 1
  // Past either end there is no toggle, so focus stays where it is.
  toggles[next]?.focus()
}
