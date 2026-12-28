import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { expect, test, vi } from 'vitest'
import { HabitsProvider } from '../../state/HabitsProvider.tsx'
import { seedStore } from '../../test/seedStore.ts'
import { OverviewPage } from './OverviewPage.tsx'
import { RecentDays } from './RecentDays.tsx'

// Keeps the real component but records each time it renders. Every habit's row
// contains exactly one, so it shows how many rows rendered.
vi.mock('./RecentDays.tsx', { spy: true })

test('marking one habit renders only its own row', async () => {
  // One other habit has history and one has none, because their rows get their
  // days from different places.
  const store = await seedStore([
    { name: 'Read', done: ['2026-12-27'] },
    { name: 'Run' },
    { name: 'Write' },
  ])
  render(
    <MemoryRouter>
      <HabitsProvider store={store}>
        <OverviewPage today="2026-12-28" />
      </HabitsProvider>
    </MemoryRouter>,
  )
  const toggle = await screen.findByRole('button', {
    name: 'Mark Run as done today',
  })
  vi.mocked(RecentDays).mockClear()

  fireEvent.click(toggle)

  expect(toggle).toHaveAttribute('aria-pressed', 'true')
  expect(RecentDays).toHaveBeenCalledOnce()
})
