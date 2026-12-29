import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { AppRoutes } from '../../AppRoutes.tsx'
import type { CalendarDay } from '../../domain/calendarDay.ts'
import { useHabits } from '../../state/useHabits.ts'
import type { HabitStore } from '../../storage/habitStore.ts'
import { seedStore } from '../../test/seedStore.ts'
import { downloadFile } from './downloadFile.ts'

// jsdom can't download files, so this records what would have been downloaded.
vi.mock('./downloadFile.ts', () => ({ downloadFile: vi.fn() }))

beforeEach(() => {
  vi.mocked(downloadFile).mockClear()
})

const page = (today: CalendarDay) => (
  <MemoryRouter initialEntries={['/settings']}>
    <AppRoutes today={today} />
  </MemoryRouter>
)

function openSettings(store: HabitStore) {
  void useHabits.getState().actions.start(store)
  const { rerender } = render(page('2026-12-28'))
  return {
    user: userEvent.setup(),
    changeToday: (today: CalendarDay) => rerender(page(today)),
  }
}

const findButton = () => screen.findByRole('button', { name: 'Download CSV' })

test('downloads every habit, active and archived, in a file named after today', async () => {
  const { user, changeToday } = openSettings(
    await seedStore([
      { name: 'Read', done: ['2026-12-28', '2026-12-27'] },
      { name: 'Walk', archived: true, daysPerWeek: 3 },
    ]),
  )

  await user.click(await findButton())

  expect(downloadFile).toHaveBeenCalledExactlyOnceWith(
    'streakly-2026-12-28.csv',
    '\uFEFFhabit,goal,created_on,archived,completed_on\r\n' +
      'Read,daily,2026-12-01,no,2026-12-27\r\n' +
      'Read,daily,2026-12-01,no,2026-12-28\r\n' +
      'Walk,3 per week,2026-12-01,yes,\r\n',
    'text/csv;charset=utf-8',
  )
  expect(screen.getByRole('status')).toHaveTextContent(
    'Downloaded streakly-2026-12-28.csv.',
  )

  // The message is about the file that was saved, even after midnight.
  changeToday('2026-12-29')
  expect(screen.getByRole('status')).toHaveTextContent(
    'Downloaded streakly-2026-12-28.csv.',
  )
})

test('says so when there is nothing to export', async () => {
  openSettings(await seedStore([]))

  expect(
    await screen.findByText('There is nothing to export yet.'),
  ).toBeInTheDocument()
  expect(
    screen.queryByRole('button', { name: 'Download CSV' }),
  ).not.toBeInTheDocument()
})

test('when habits cannot be loaded, offers to try again and keeps the other settings', async () => {
  const store = await seedStore([{ name: 'Read' }])
  const load = vi
    .spyOn(store, 'load')
    .mockRejectedValueOnce(new Error('Your habits could not be loaded.'))
  const { user } = openSettings(store)

  expect(
    await screen.findByText('Your habits could not be loaded.'),
  ).toBeInTheDocument()
  await user.click(screen.getByRole('radio', { name: 'Sunday' }))
  expect(screen.getByRole('radio', { name: 'Sunday' })).toBeChecked()

  await user.click(screen.getByRole('button', { name: 'Try again' }))

  expect(await findButton()).toBeInTheDocument()
  expect(load).toHaveBeenCalledTimes(2)
})

test('says when the download could not start', async () => {
  const { user } = openSettings(await seedStore([{ name: 'Read' }]))
  vi.mocked(downloadFile).mockImplementationOnce(() => {
    throw new Error('blocked')
  })

  await user.click(await findButton())

  expect(screen.getByRole('alert')).toHaveTextContent(
    'The file couldn’t be created. Try again.',
  )
  expect(screen.queryByText(/^Downloaded/)).not.toBeInTheDocument()
})

test('includes a day marked just before', async () => {
  const { user } = openSettings(await seedStore([{ name: 'Read' }]))
  const button = await findButton()
  act(() => {
    useHabits.getState().actions.toggleDay('Read', '2026-12-28', false)
  })

  await user.click(button)

  await waitFor(() =>
    expect(vi.mocked(downloadFile).mock.lastCall?.[1]).toContain(
      'Read,daily,2026-12-01,no,2026-12-28',
    ),
  )
})
