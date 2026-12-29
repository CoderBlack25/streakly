import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { expect, test } from 'vitest'
import { AppRoutes } from '../../AppRoutes.tsx'
import { useHabits } from '../../state/useHabits.ts'
import { seedStore } from '../../test/seedStore.ts'

/** Opens the main page, then Settings, as a user would. */
async function openSettings(
  habit: Parameters<typeof seedStore>[0][number] = { name: 'Read' },
) {
  void useHabits.getState().actions.start(await seedStore([habit]))
  render(
    <MemoryRouter>
      <AppRoutes today="2026-12-28" />
    </MemoryRouter>,
  )
  await screen.findByRole('link', { name: 'Read' })
  const user = userEvent.setup()
  await user.click(screen.getByRole('link', { name: 'Settings' }))
  return user
}

/** The heatmap row, counting from 0, that holds Monday 28 December 2026. */
function rowOfMonday() {
  const row = screen
    .getByLabelText(/^Monday 28 December 2026/)
    .closest('[role="row"]')
  return screen.getAllByRole('row').findIndex((other) => other === row)
}

test('opens from the main page and goes back', async () => {
  const user = await openSettings()

  expect(
    screen.getByRole('heading', { level: 1, name: 'Settings' }),
  ).toHaveFocus()
  expect(document.title).toBe('Settings | Streakly')

  await user.click(screen.getByRole('link', { name: 'All habits' }))
  expect(
    screen.getByRole('heading', { level: 1, name: 'Today' }),
  ).toBeInTheDocument()
})

test('starts weeks on Monday, and a change to Sunday reaches the heatmap', async () => {
  const user = await openSettings()
  expect(screen.getByRole('radio', { name: 'Monday' })).toBeChecked()

  await user.click(screen.getByRole('link', { name: 'All habits' }))
  await user.click(screen.getByRole('link', { name: 'Read' }))
  expect(rowOfMonday()).toBe(0)

  await user.click(screen.getByRole('link', { name: 'All habits' }))
  await user.click(screen.getByRole('link', { name: 'Settings' }))
  await user.click(screen.getByRole('radio', { name: 'Sunday' }))
  await user.click(screen.getByRole('link', { name: 'All habits' }))
  await user.click(screen.getByRole('link', { name: 'Read' }))
  expect(rowOfMonday()).toBe(1)
})

test('follows the device until a theme is chosen', async () => {
  const user = await openSettings()
  const themes = within(screen.getByRole('group', { name: 'Theme' }))
  expect(themes.getByRole('radio', { name: 'Match my device' })).toBeChecked()

  await user.click(themes.getByRole('radio', { name: 'Dark' }))

  expect(themes.getByRole('radio', { name: 'Dark' })).toBeChecked()
  expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
})

test('changing the week start changes weekly streaks on both pages', async () => {
  // A Saturday and a Sunday are in the same week only if it starts on Monday.
  const user = await openSettings({
    name: 'Read',
    daysPerWeek: 2,
    done: ['2026-12-26', '2026-12-27'],
  })
  expect(
    screen.getByRole('group', { name: 'Weeks start on' }),
  ).toHaveAccessibleDescription(
    'Also decides which days count together for weekly goals.',
  )
  await user.click(screen.getByRole('link', { name: 'All habits' }))
  expect(screen.getByText('week').parentElement).toHaveTextContent('1 week')

  await user.click(screen.getByRole('link', { name: 'Settings' }))
  await user.click(screen.getByRole('radio', { name: 'Sunday' }))
  await user.click(screen.getByRole('link', { name: 'All habits' }))
  expect(screen.getByText('weeks').parentElement).toHaveTextContent('0 weeks')

  await user.click(screen.getByRole('link', { name: 'Read' }))
  expect(screen.getByText('week streak').parentElement).toHaveTextContent(
    '0 week streak',
  )
})
