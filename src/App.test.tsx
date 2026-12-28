import { act, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import App from './App.tsx'
import { HabitsProvider } from './state/HabitsProvider.tsx'
import { seedStore } from './test/seedStore.ts'

afterEach(() => {
  vi.useRealTimers()
})

test('a safe streak becomes at risk when midnight passes', async () => {
  const store = await seedStore([{ name: 'Read', done: ['2026-12-28'] }])
  // Only the clock and timeouts are faked: IndexedDB needs the rest to work.
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
  vi.setSystemTime(new Date(2026, 11, 28, 23, 59, 50))
  render(
    <MemoryRouter>
      <HabitsProvider store={store}>
        <App />
      </HabitsProvider>
    </MemoryRouter>,
  )
  await vi.waitFor(() => screen.getByText('Done today'))
  expect(screen.getByText('Monday 28 December')).toBeInTheDocument()

  act(() => vi.advanceTimersByTime(10_000))

  expect(screen.getByText('Tuesday 29 December')).toBeInTheDocument()
  expect(screen.getByText('At risk: not done today')).toBeInTheDocument()
})
