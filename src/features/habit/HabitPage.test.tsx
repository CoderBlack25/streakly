import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Profiler } from 'react'
import { MemoryRouter } from 'react-router'
import { describe, expect, test, vi } from 'vitest'
import { AppRoutes } from '../../AppRoutes.tsx'
import { addCalendarDays, type CalendarDay } from '../../domain/calendarDay.ts'
import { HabitsProvider } from '../../state/HabitsProvider.tsx'
import { createHabitStore, type HabitStore } from '../../storage/habitStore.ts'
import { StorageError } from '../../storage/storageError.ts'
import { seedStore } from '../../test/seedStore.ts'

const today = '2026-12-28'

/** Opens the page of the habit called "Read" and waits for it to load. */
async function openPage(
  store: HabitStore,
  { path = '/habits/Read', onCommit = () => {} } = {},
) {
  render(
    <MemoryRouter initialEntries={[path]}>
      {/* Outside the provider, because React doesn't tell a Profiler about
          changes that reach the components inside it only through context. */}
      <Profiler id="page" onRender={onCommit}>
        <HabitsProvider store={store}>
          <AppRoutes today={today} />
        </HabitsProvider>
      </Profiler>
    </MemoryRouter>,
  )
  await waitFor(() => {
    expect(screen.queryByText('Loading your habits…')).not.toBeInTheDocument()
  })
  return userEvent.setup()
}

/** A heatmap cell, found by its date written in full. */
const getCell = (date: string) =>
  screen.getByLabelText(new RegExp(`^${date}, \\d completions?$`))

const currentStreak = () =>
  screen.getByText('day streak').parentElement?.textContent

const history = () => within(screen.getByRole('list', { name: 'History' }))

/** The given number of days in a row, ending on the last one. */
const run = (length: number, lastDay: CalendarDay) =>
  Array.from({ length }, (_, index) => addCalendarDays(lastDay, -index))

describe('streaks', () => {
  test('shows both streaks and what marking today would do', async () => {
    await openPage(
      await seedStore([
        {
          name: 'Read',
          done: [...run(3, '2026-12-27'), ...run(5, '2026-12-10')],
        },
      ]),
    )

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Read')
    expect(currentStreak()).toBe('3 day streak')
    expect(screen.getByText('Longest: 5 days')).toBeInTheDocument()
    expect(
      screen.getByText('At risk. Mark today to make it 4.'),
    ).toBeInTheDocument()
  })

  test('marking today updates the heatmap and the streak in the same render', async () => {
    const snapshots: string[] = []
    const store = await seedStore([
      { name: 'Read', done: run(3, '2026-12-27') },
    ])
    const user = await openPage(store, {
      // React calls this each time it has finished changing the page.
      onCommit: () => {
        const cell = document.querySelector(`[data-day="${today}"]`)
        const streak = screen.queryByText('day streak')?.parentElement
        snapshots.push(
          `${streak?.textContent}, today has shade ${cell?.getAttribute('data-shade')}`,
        )
      },
    })
    snapshots.length = 0

    await user.click(
      screen.getByRole('button', { name: 'Mark Read as done today' }),
    )

    // One render, with both changes in it. If they arrived separately, there
    // would be a first snapshot where they disagree.
    expect(snapshots).toEqual(['4 day streak, today has shade 3'])
  })
})

describe('heatmap', () => {
  test('has a named cell for each day of the last 12 months', async () => {
    await openPage(await seedStore([{ name: 'Read', done: ['2026-12-28'] }]))

    const grid = screen.getByRole('grid', { name: 'Last 12 months' })
    const cells = grid.querySelectorAll('[role="gridcell"]')
    expect(cells).toHaveLength(365)
    expect(getCell('Monday 28 December 2026')).toHaveAccessibleName(
      'Monday 28 December 2026, 1 completion',
    )
    expect(getCell('Sunday 27 December 2026')).toHaveAccessibleName(
      'Sunday 27 December 2026, 0 completions',
    )
    expect(getCell('Monday 28 December 2026')).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(screen.queryByLabelText(/^Tuesday 29 December 2026/)).toBeNull()
  })

  test('shades days by their place in a streak that began before the range', async () => {
    // The first visible day is 29 December 2025, day 8 of this run.
    await openPage(
      await seedStore([{ name: 'Read', done: run(8, '2025-12-29') }]),
    )

    expect(getCell('Monday 29 December 2025')).toHaveAttribute(
      'data-shade',
      '4',
    )
  })

  test('clicking a past day joins two runs and is saved', async () => {
    const user = await openPage(
      await seedStore([
        { name: 'Read', done: [...run(2, today), ...run(3, '2026-12-25')] },
      ]),
    )
    expect(currentStreak()).toBe('2 day streak')

    await user.click(getCell('Saturday 26 December 2026'))

    expect(currentStreak()).toBe('6 day streak')
    await waitFor(async () => {
      expect((await createHabitStore().load()).completions).toContainEqual({
        habitId: 'Read',
        date: '2026-12-26',
      })
    })
  })

  test('puts the cell and the streak back when saving fails', async () => {
    const store = await seedStore([{ name: 'Read', done: ['2026-12-28'] }])
    vi.spyOn(store, 'addCompletion').mockRejectedValueOnce(
      new StorageError('saveFailed', undefined),
    )
    const user = await openPage(store)

    await user.click(getCell('Sunday 27 December 2026'))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Read: The change wasn’t saved. Try again.',
    )
    expect(getCell('Sunday 27 December 2026')).toHaveAttribute(
      'data-shade',
      '0',
    )
    expect(currentStreak()).toBe('1 day streak')
  })

  test('starts weeks on Monday, and remembers a change to Sunday', async () => {
    const store = await seedStore([{ name: 'Read' }])
    const user = await openPage(store)
    const rowOfToday = () => {
      const row = getCell('Monday 28 December 2026').closest('[role="row"]')
      return screen.getAllByRole('row').findIndex((other) => other === row)
    }
    expect(screen.getByRole('radio', { name: 'Monday' })).toBeChecked()
    expect(rowOfToday()).toBe(0)

    await user.click(screen.getByRole('radio', { name: 'Sunday' }))

    expect(rowOfToday()).toBe(1)
    expect(localStorage.getItem('week-start')).toBe('sunday')
  })

  test('uses the week start saved earlier', async () => {
    localStorage.setItem('week-start', 'sunday')
    await openPage(await seedStore([{ name: 'Read' }]))

    expect(screen.getByRole('radio', { name: 'Sunday' })).toBeChecked()
  })
})

describe('heatmap keyboard', () => {
  test('is a single Tab stop that starts on today', async () => {
    const user = await openPage(await seedStore([{ name: 'Read' }]))
    const grid = screen.getByRole('grid')

    expect(grid.querySelectorAll('[tabindex="0"]')).toHaveLength(1)
    screen.getByRole('button', { name: 'Mark Read as done today' }).focus()
    await user.tab()
    expect(getCell('Monday 28 December 2026')).toHaveFocus()
    await user.tab()
    expect(grid).not.toContainElement(document.activeElement as HTMLElement)
  })

  test('moves by a day or a week, and remembers the place', async () => {
    const user = await openPage(await seedStore([{ name: 'Read' }]))
    getCell('Monday 28 December 2026').focus()

    await user.keyboard('{ArrowUp}')
    expect(getCell('Sunday 27 December 2026')).toHaveFocus()
    await user.keyboard('{ArrowLeft}')
    expect(getCell('Sunday 20 December 2026')).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    expect(getCell('Monday 21 December 2026')).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(getCell('Monday 28 December 2026')).toHaveFocus()

    await user.keyboard('{ArrowLeft}')
    await user.tab()
    await user.tab({ shift: true })
    expect(getCell('Monday 21 December 2026')).toHaveFocus()
  })

  test('stops at both ends of the range', async () => {
    const user = await openPage(await seedStore([{ name: 'Read' }]))
    getCell('Monday 28 December 2026').focus()

    await user.keyboard('{ArrowDown}{ArrowRight}')
    expect(getCell('Monday 28 December 2026')).toHaveFocus()

    await user.keyboard('{Home}{ArrowUp}{ArrowLeft}')
    expect(getCell('Monday 29 December 2025')).toHaveFocus()

    await user.keyboard('{End}')
    expect(getCell('Monday 28 December 2026')).toHaveFocus()
  })

  test('toggles the focused day with Space and with Enter', async () => {
    const user = await openPage(await seedStore([{ name: 'Read' }]))
    getCell('Monday 28 December 2026').focus()

    await user.keyboard(' ')
    expect(getCell('Monday 28 December 2026')).toHaveAccessibleName(
      'Monday 28 December 2026, 1 completion',
    )
    await user.keyboard('{Enter}')
    expect(getCell('Monday 28 December 2026')).toHaveAccessibleName(
      'Monday 28 December 2026, 0 completions',
    )
  })
})

describe('marking another day', () => {
  const typeDate = async (
    user: ReturnType<typeof userEvent.setup>,
    date: string,
  ) => {
    const input = screen.getByLabelText('Mark another day')
    await user.clear(input)
    await user.type(input, date)
  }

  test('marks a day from before the heatmap and before the habit existed', async () => {
    const user = await openPage(
      await seedStore([{ name: 'Read', createdOn: '2026-12-01' }]),
    )

    await typeDate(user, '2024-02-29')
    await user.click(screen.getByRole('button', { name: 'Mark as done' }))

    expect(screen.getByText('Longest: 1 day')).toBeInTheDocument()
    expect(history().getByText('Thursday 29 February 2024')).toBeInTheDocument()
  })

  test('offers to unmark a day that is already done', async () => {
    const user = await openPage(
      await seedStore([{ name: 'Read', done: ['2024-02-29'] }]),
    )

    await typeDate(user, '2024-02-29')
    await user.click(screen.getByRole('button', { name: 'Unmark' }))

    expect(screen.getByText('Longest: 0 days')).toBeInTheDocument()
  })

  test.each([
    ['a future day', '2026-12-29'],
    ['a mistyped year', '0202-12-01'],
    ['nothing', ''],
  ])('refuses %s', async (_, date) => {
    const user = await openPage(await seedStore([{ name: 'Read' }]))

    if (date) await typeDate(user, date)
    await user.click(screen.getByRole('button', { name: 'Mark as done' }))

    const input = screen.getByLabelText('Mark another day')
    expect(input).toHaveAccessibleDescription(
      'Enter a date from 1900 up to today.',
    )
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect((await createHabitStore().load()).completions).toEqual([])
  })
})

describe('history', () => {
  test('lists done days, newest first, with their place in the streak', async () => {
    await openPage(
      await seedStore([{ name: 'Read', done: [...run(2, today), '2026-12-01'] }]),
    )

    expect(
      history()
        .getAllByRole('listitem')
        .map((item) => item.querySelector('p')?.textContent),
    ).toEqual([
      'Monday 28 December 2026 Day 2 of a streak',
      'Sunday 27 December 2026 Day 1 of a streak',
      'Tuesday 1 December 2026 Day 1 of a streak',
    ])
  })

  test('shows 30 days at a time', async () => {
    const user = await openPage(
      await seedStore([{ name: 'Read', done: run(70, today) }]),
    )

    expect(history().getAllByRole('listitem')).toHaveLength(30)
    await user.click(screen.getByRole('button', { name: 'Show older days' }))
    expect(history().getAllByRole('listitem')).toHaveLength(60)
    await user.click(screen.getByRole('button', { name: 'Show older days' }))
    expect(history().getAllByRole('listitem')).toHaveLength(70)
    expect(
      screen.queryByRole('button', { name: 'Show older days' }),
    ).not.toBeInTheDocument()
  })

  test('unmarks a day and keeps the keyboard user in place', async () => {
    const user = await openPage(
      await seedStore([{ name: 'Read', done: run(2, today) }]),
    )

    await user.click(
      screen.getByRole('button', { name: 'Unmark Sunday 27 December 2026' }),
    )

    expect(currentStreak()).toBe('1 day streak')
    expect(history().getAllByRole('listitem')).toHaveLength(1)
    expect(screen.getByRole('heading', { name: 'History' })).toHaveFocus()
  })

  test('says so when there is none', async () => {
    await openPage(await seedStore([{ name: 'Read' }]))

    expect(screen.getByText('No days marked yet.')).toBeInTheDocument()
  })
})

describe('what a screen reader is told', () => {
  test('says nothing until something changes', async () => {
    await openPage(await seedStore([{ name: 'Read', done: [today] }]))

    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  test('names the day and the new streak after each change', async () => {
    const user = await openPage(
      await seedStore([{ name: 'Read', done: [today] }]),
    )

    await user.click(getCell('Sunday 27 December 2026'))
    expect(screen.getByRole('status')).toHaveTextContent(
      'Sunday 27 December 2026 marked as done. Current streak: 2 days.',
    )

    await user.click(
      screen.getByRole('button', { name: 'Unmark Sunday 27 December 2026' }),
    )
    expect(screen.getByRole('status')).toHaveTextContent(
      'Sunday 27 December 2026 unmarked. Current streak: 1 day.',
    )
  })

  test('corrects itself when saving fails', async () => {
    const store = await seedStore([{ name: 'Read' }])
    vi.spyOn(store, 'addCompletion').mockRejectedValueOnce(
      new StorageError('saveFailed', undefined),
    )
    const user = await openPage(store)

    await user.click(getCell('Monday 28 December 2026'))

    await screen.findByRole('alert')
    expect(screen.getByRole('status')).toHaveTextContent(
      'Monday 28 December 2026 unmarked. Current streak: 0 days.',
    )
  })
})

describe('getting around', () => {
  test('opens from the overview and goes back', async () => {
    const user = await openPage(await seedStore([{ name: 'Read' }]), {
      path: '/',
    })

    await user.click(screen.getByRole('link', { name: 'Read' }))
    expect(screen.getByRole('grid')).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'All habits' }))
    expect(
      screen.getByRole('heading', { level: 1, name: 'Today' }),
    ).toBeInTheDocument()
  })

  test('opens an archived habit from the overview', async () => {
    const user = await openPage(
      await seedStore([{ name: 'Read', archived: true }]),
      { path: '/' },
    )

    await user.click(screen.getByText('Archived habits (1)'))
    await user.click(screen.getByRole('link', { name: 'Read' }))

    expect(screen.getByText('This habit is archived.')).toBeInTheDocument()
  })

  test.each(['/habits/unknown', '/nowhere'])(
    'explains when there is nothing at %s',
    async (path) => {
      await openPage(await seedStore([{ name: 'Read' }]), { path })

      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
        'Page not found',
      )
      expect(
        screen.getByRole('link', { name: 'All habits' }),
      ).toBeInTheDocument()
    },
  )

  test('shows the history of an archived habit and can restore it', async () => {
    const user = await openPage(
      await seedStore([{ name: 'Read', archived: true, done: [today] }]),
    )
    expect(screen.getByText('This habit is archived.')).toBeInTheDocument()
    expect(currentStreak()).toBe('1 day streak')

    await user.click(screen.getByRole('button', { name: 'Restore' }))

    await waitFor(() => {
      expect(
        screen.queryByText('This habit is archived.'),
      ).not.toBeInTheDocument()
    })
  })
})
