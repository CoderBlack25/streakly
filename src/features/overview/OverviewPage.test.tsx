import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, onTestFinished, test, vi } from 'vitest'
import type { CalendarDay } from '../../domain/calendarDay.ts'
import { useHabits } from '../../state/useHabits.ts'
import { createHabitStore, type HabitStore } from '../../storage/habitStore.ts'
import { StorageError } from '../../storage/storageError.ts'
import { seedStore } from '../../test/seedStore.ts'
import { OverviewPage } from './OverviewPage.tsx'

const today = '2026-12-28'
const saveFailure = new StorageError('saveFailed', undefined)

function renderPage(store: HabitStore, day: CalendarDay = today) {
  void useHabits.getState().actions.start(store)
  render(
    <MemoryRouter>
      <OverviewPage today={day} />
    </MemoryRouter>,
  )
  return userEvent.setup()
}

const findToggle = (name: string) =>
  screen.findByRole('button', { name: `Mark ${name} as done today` })

/** The list row for a habit, found through its toggle. */
async function findRow(name: string) {
  const row = (await findToggle(name)).closest('li')
  if (!row) throw new Error(`No row for ${name}`)
  return within(row)
}

/** The number and its unit are separate elements, so this returns both. */
const streakIn = (row: Awaited<ReturnType<typeof findRow>>) =>
  row.getByText(/^days?$/).parentElement

describe('today', () => {
  test('shows each active habit with its status and streak', async () => {
    renderPage(
      await seedStore([
        { name: 'Read', done: ['2026-12-27', '2026-12-28'] },
        { name: 'Walk', done: ['2026-12-25', '2026-12-26', '2026-12-27'] },
        { name: 'Write', done: ['2026-12-20'] },
        { name: 'Paint', archived: true },
      ]),
    )

    const read = await findRow('Read')
    expect(await findToggle('Read')).toHaveAttribute('aria-pressed', 'true')
    expect(read.getByText('Done today')).toBeInTheDocument()
    expect(streakIn(read)).toHaveTextContent(/^2 days$/)

    const walk = await findRow('Walk')
    expect(await findToggle('Walk')).toHaveAttribute('aria-pressed', 'false')
    expect(walk.getByText('At risk: not done today')).toBeInTheDocument()
    expect(streakIn(walk)).toHaveTextContent(/^3 days$/)

    const write = await findRow('Write')
    expect(write.getByText('Not done today')).toBeInTheDocument()
    expect(streakIn(write)).toHaveTextContent(/^0 days$/)

    expect(
      screen.queryByRole('button', { name: 'Mark Paint as done today' }),
    ).not.toBeInTheDocument()
  })

  test('shows the last 14 days', async () => {
    renderPage(
      await seedStore([
        // 14 December is 15 days ago counting today, so it is not included.
        { name: 'Read', done: ['2026-12-14', '2026-12-15', '2026-12-28'] },
      ]),
    )

    expect(
      (await findRow('Read')).getByRole('img', {
        name: 'Done on 2 of the last 14 days',
      }),
    ).toBeInTheDocument()
  })

  test('marking today updates the row and is still there after reopening', async () => {
    const user = renderPage(
      await seedStore([{ name: 'Read', done: ['2026-12-27'] }]),
    )
    const row = await findRow('Read')
    expect(streakIn(row)).toHaveTextContent(/^1 day$/)

    await user.click(await findToggle('Read'))

    expect(await findToggle('Read')).toHaveAttribute('aria-pressed', 'true')
    expect(streakIn(row)).toHaveTextContent(/^2 days$/)
    expect(row.getByText('Done today')).toBeInTheDocument()
    await waitFor(async () => {
      expect((await createHabitStore().load()).completions).toContainEqual({
        habitId: 'Read',
        date: today,
      })
    })
  })

  test('unmarking today brings the streak back to yesterday', async () => {
    const user = renderPage(
      await seedStore([{ name: 'Read', done: ['2026-12-27', '2026-12-28'] }]),
    )

    await user.click(await findToggle('Read'))

    const row = await findRow('Read')
    expect(streakIn(row)).toHaveTextContent(/^1 day$/)
    expect(row.getByText('At risk: not done today')).toBeInTheDocument()
  })

  test('marks every habit using only the keyboard', async () => {
    const user = renderPage(
      await seedStore([{ name: 'Read' }, { name: 'Walk' }, { name: 'Write' }]),
    )
    await findToggle('Read')

    await user.tab()
    expect(await findToggle('Read')).toHaveFocus()
    await user.keyboard(' {ArrowDown}{Enter}{ArrowDown} ')

    for (const name of ['Read', 'Walk', 'Write']) {
      expect(await findToggle(name)).toHaveAttribute('aria-pressed', 'true')
    }
    expect(await findToggle('Write')).toHaveFocus()

    // The arrows stop at both ends instead of jumping to the other one.
    await user.keyboard('{ArrowDown}')
    expect(await findToggle('Write')).toHaveFocus()
    await user.keyboard('{ArrowUp}{ArrowUp}{ArrowUp}')
    expect(await findToggle('Read')).toHaveFocus()
  })

  test('undoes the mark and says why when saving fails', async () => {
    const store = await seedStore([{ name: 'Read', done: ['2026-12-27'] }])
    vi.spyOn(store, 'addCompletion').mockRejectedValueOnce(saveFailure)
    const user = renderPage(store)

    await user.click(await findToggle('Read'))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Read: The change wasn’t saved. Try again.',
    )
    expect(await findToggle('Read')).toHaveAttribute('aria-pressed', 'false')
    expect(streakIn(await findRow('Read'))).toHaveTextContent(/^1 day$/)

    // Trying again clears the old message.
    await user.click(await findToggle('Read'))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})

describe('adding a habit', () => {
  test('invites a new user to add one, then shows and saves it', async () => {
    const user = renderPage(createHabitStore())
    expect(await screen.findByText(/No habits yet/)).toBeInTheDocument()

    const input = screen.getByRole('textbox', { name: 'New habit' })
    await user.type(input, '  Read before bed  {Enter}')

    expect(await findToggle('Read before bed')).toBeInTheDocument()
    expect(input).toHaveValue('')
    expect(screen.queryByText(/No habits yet/)).not.toBeInTheDocument()
    expect((await createHabitStore().load()).habits).toEqual([
      {
        id: expect.any(String),
        name: 'Read before bed',
        createdOn: today,
        archived: false,
      },
    ])
  })

  test('asks for a name when it is blank', async () => {
    const user = renderPage(createHabitStore())
    const input = await screen.findByRole('textbox', { name: 'New habit' })

    await user.type(input, '   {Enter}')

    expect(input).toBeInvalid()
    expect(input).toHaveAccessibleDescription('Enter a name for the habit.')
    expect((await createHabitStore().load()).habits).toEqual([])
  })

  test('keeps the typed name when saving fails', async () => {
    const store = createHabitStore()
    vi.spyOn(store, 'saveHabit').mockRejectedValueOnce(saveFailure)
    const user = renderPage(store)
    const input = await screen.findByRole('textbox', { name: 'New habit' })

    await user.type(input, 'Read{Enter}')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The change wasn’t saved. Try again.',
    )
    expect(input).toHaveValue('Read')
  })

  test('asks the browser to protect the data after the first habit only', async () => {
    const persist = vi.fn(async () => true)
    // jsdom has no navigator.storage, so add one for this test only.
    Object.defineProperty(navigator, 'storage', {
      value: { persist },
      configurable: true,
    })
    onTestFinished(() => {
      Reflect.deleteProperty(navigator, 'storage')
    })
    const user = renderPage(createHabitStore())
    const input = await screen.findByRole('textbox', { name: 'New habit' })
    expect(persist).not.toHaveBeenCalled()

    await user.type(input, 'Read{Enter}')
    await findToggle('Read')
    await user.type(input, 'Walk{Enter}')
    await findToggle('Walk')

    expect(persist).toHaveBeenCalledTimes(1)
  })
})

describe('editing a habit', () => {
  test('renames it and returns focus to where the user was', async () => {
    const user = renderPage(await seedStore([{ name: 'Read' }]))
    await user.click(await screen.findByRole('button', { name: 'Edit Read' }))

    const input = screen.getByRole('textbox', { name: 'Habit name' })
    expect(input).toHaveFocus()
    await user.clear(input)
    await user.type(input, 'Read 20 pages{Enter}')

    expect(
      await screen.findByRole('button', { name: 'Edit Read 20 pages' }),
    ).toHaveFocus()
    expect((await createHabitStore().load()).habits).toMatchObject([
      { id: 'Read', name: 'Read 20 pages', createdOn: '2026-12-01' },
    ])
  })

  test.each(['Escape', 'Cancel button'])(
    'leaves the name alone after %s',
    async (way) => {
      const user = renderPage(await seedStore([{ name: 'Read' }]))
      await user.click(await screen.findByRole('button', { name: 'Edit Read' }))
      await user.type(
        screen.getByRole('textbox', { name: 'Habit name' }),
        ' more',
      )

      if (way === 'Escape') {
        await user.keyboard('{Escape}')
      } else {
        await user.click(screen.getByRole('button', { name: 'Cancel' }))
      }

      expect(screen.getByRole('button', { name: 'Edit Read' })).toHaveFocus()
    },
  )
})

describe('archiving a habit', () => {
  test('hides it, and restoring brings its streak back', async () => {
    const user = renderPage(
      await seedStore([{ name: 'Read', done: ['2026-12-27', '2026-12-28'] }]),
    )
    await user.click(await screen.findByRole('button', { name: 'Edit Read' }))
    await user.click(screen.getByRole('button', { name: 'Archive' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Archived Read')
    expect(
      screen.queryByRole('button', { name: 'Mark Read as done today' }),
    ).not.toBeInTheDocument()
    // Its row is gone, so focus moves somewhere sensible instead of being lost.
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus()

    await user.click(screen.getByText('Archived habits (1)'))
    await user.click(screen.getByRole('button', { name: 'Restore Read' }))

    expect(streakIn(await findRow('Read'))).toHaveTextContent(/^2 days$/)
    expect(screen.queryByText(/Archived habits/)).not.toBeInTheDocument()
  })

  test('keeps the habit and says why when saving fails', async () => {
    const store = await seedStore([{ name: 'Read' }])
    vi.spyOn(store, 'saveHabit').mockRejectedValueOnce(saveFailure)
    const user = renderPage(store)
    await user.click(await screen.findByRole('button', { name: 'Edit Read' }))

    await user.click(screen.getByRole('button', { name: 'Archive' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Read: The change wasn’t saved. Try again.',
    )
    expect((await createHabitStore().load()).habits).toMatchObject([
      { archived: false },
    ])
  })
})

test('offers another try when habits cannot be loaded', async () => {
  const store = await seedStore([{ name: 'Read' }])
  vi.spyOn(store, 'load').mockRejectedValueOnce(
    new StorageError('loadFailed', undefined),
  )
  const user = renderPage(store)

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Your habits couldn’t be loaded.',
  )
  await user.click(screen.getByRole('button', { name: 'Try again' }))

  expect(await findToggle('Read')).toBeInTheDocument()
})

describe('weekly goals', () => {
  // Three days in each of the weeks starting on Monday 14 and 21 December.
  const twoGoodWeeks: CalendarDay[] = [
    '2026-12-14',
    '2026-12-16',
    '2026-12-18',
    '2026-12-21',
    '2026-12-23',
    '2026-12-25',
  ]
  const friday = '2027-01-01'

  const savedHabits = async () => (await createHabitStore().load()).habits

  test('adds a habit with a goal, then goes back to every day', async () => {
    const user = renderPage(createHabitStore())
    const input = await screen.findByRole('textbox', { name: 'New habit' })
    const goal = screen.getByRole('combobox', { name: 'Goal' })
    expect(goal).toHaveDisplayValue('Every day')

    await user.selectOptions(goal, '3 days a week')
    await user.type(input, 'Swim{Enter}')

    const row = await findRow('Swim')
    expect(row.getByText('0 of 3 days this week')).toBeInTheDocument()
    expect(goal).toHaveDisplayValue('Every day')
    expect(await savedHabits()).toMatchObject([{ name: 'Swim', daysPerWeek: 3 }])

    await user.type(input, 'Read{Enter}')
    await findToggle('Read')
    const read = (await savedHabits()).find(({ name }) => name === 'Read')
    expect(read?.daysPerWeek).toBeUndefined()
  })

  test('shows progress and a streak in weeks', async () => {
    const user = renderPage(
      await seedStore([
        { name: 'Swim', daysPerWeek: 3, done: [...twoGoodWeeks, '2026-12-30'] },
      ]),
      '2026-12-31',
    )
    const row = await findRow('Swim')
    expect(row.getByText('1 of 3 days this week')).toBeInTheDocument()
    expect(row.getByText('weeks').parentElement).toHaveTextContent(/^2 weeks$/)

    await user.click(await findToggle('Swim'))

    expect(await findToggle('Swim')).toHaveAttribute('aria-pressed', 'true')
    expect(row.getByText('2 of 3 days this week')).toBeInTheDocument()
  })

  test('says when every day left is needed', async () => {
    renderPage(
      await seedStore([{ name: 'Swim', daysPerWeek: 3, done: twoGoodWeeks }]),
      friday,
    )

    const row = await findRow('Swim')
    expect(row.getByText('At risk: 0 of 3 days this week')).toBeInTheDocument()
  })

  test('keeps today unmarked when the goal was met without it', async () => {
    const store = await seedStore([
      {
        name: 'Swim',
        daysPerWeek: 3,
        done: ['2026-12-28', '2026-12-29', '2026-12-30'],
      },
    ])
    const user = renderPage(store, friday)

    const row = await findRow('Swim')
    expect(row.getByText('Goal met: 3 days this week')).toBeInTheDocument()
    expect(await findToggle('Swim')).toHaveAttribute('aria-pressed', 'false')

    // Pressing it must mark today, not try to unmark it.
    await user.click(await findToggle('Swim'))
    expect(row.getByText('Goal met: 4 days this week')).toBeInTheDocument()
    await waitFor(async () => {
      expect((await createHabitStore().load()).completions).toContainEqual({
        habitId: 'Swim',
        date: friday,
      })
    })
  })

  test('changing a goal warns about past streaks and recalculates them', async () => {
    const user = renderPage(
      await seedStore([{ name: 'Swim', daysPerWeek: 3, done: twoGoodWeeks }]),
    )
    const warning = 'This recalculates past streaks too.'
    await user.click(await screen.findByRole('button', { name: 'Edit Swim' }))
    const form = screen
      .getByRole('textbox', { name: 'Habit name' })
      .closest('form')!
    const goal = within(form).getByRole('combobox', { name: 'Goal' })
    expect(goal).toHaveDisplayValue('3 days a week')
    expect(screen.queryByText(warning)).not.toBeInTheDocument()

    await user.selectOptions(goal, '4 days a week')
    expect(screen.getByText(warning)).toBeInTheDocument()
    await user.click(within(form).getByRole('button', { name: 'Save' }))

    const row = await findRow('Swim')
    expect(row.getByText('0 of 4 days this week')).toBeInTheDocument()
    expect(row.getByText('weeks').parentElement).toHaveTextContent(/^0 weeks$/)
    expect(await savedHabits()).toMatchObject([{ daysPerWeek: 4 }])
  })

  test('can go back to every day', async () => {
    const user = renderPage(
      await seedStore([{ name: 'Swim', daysPerWeek: 3, done: [today] }]),
    )
    await user.click(await screen.findByRole('button', { name: 'Edit Swim' }))
    const [goal] = screen.getAllByRole('combobox', { name: 'Goal' })

    await user.selectOptions(goal!, 'Every day')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(streakIn(await findRow('Swim'))).toHaveTextContent(/^1 day$/)
    expect((await savedHabits())[0]?.daysPerWeek).toBeUndefined()
  })

  test('renaming, archiving and restoring keep the goal', async () => {
    const user = renderPage(await seedStore([{ name: 'Swim', daysPerWeek: 3 }]))
    await user.click(await screen.findByRole('button', { name: 'Edit Swim' }))
    await user.type(
      screen.getByRole('textbox', { name: 'Habit name' }),
      ' laps{Enter}',
    )
    await findToggle('Swim laps')
    expect(await savedHabits()).toMatchObject([
      { name: 'Swim laps', daysPerWeek: 3 },
    ])

    await user.click(screen.getByRole('button', { name: 'Edit Swim laps' }))
    await user.click(screen.getByRole('button', { name: 'Archive' }))
    await user.click(await screen.findByText('Archived habits (1)'))
    expect(await savedHabits()).toMatchObject([
      { archived: true, daysPerWeek: 3 },
    ])

    await user.click(screen.getByRole('button', { name: 'Restore Swim laps' }))
    await findToggle('Swim laps')
    expect(await savedHabits()).toMatchObject([
      { archived: false, daysPerWeek: 3 },
    ])
  })
})
