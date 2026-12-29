import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useNavigate } from 'react-router'
import { expect, test, vi } from 'vitest'
import { AppRoutes } from './AppRoutes.tsx'
import { useHabits } from './state/useHabits.ts'
import { seedStore } from './test/seedStore.ts'

/** Stands in for the browser's own Back button. */
function BackButton() {
  const navigate = useNavigate()
  return <button onClick={() => void navigate(-1)}>Back</button>
}

async function openOverview() {
  const store = await seedStore([{ name: 'Read' }])
  void useHabits.getState().actions.start(store)
  render(
    <MemoryRouter>
      <AppRoutes today="2026-12-28" />
      <BackButton />
    </MemoryRouter>,
  )
  await screen.findByRole('link', { name: 'Read' })
  return userEvent.setup()
}

const heading = (name: string) =>
  screen.getByRole('heading', { level: 1, name })

test('leaves focus and scrolling alone when the app first opens', async () => {
  await openOverview()

  expect(document.body).toHaveFocus()
  expect(window.scrollTo).not.toHaveBeenCalled()
})

test('starts at the top of a page opened with a link, on its heading', async () => {
  const user = await openOverview()

  await user.click(screen.getByRole('link', { name: 'Read' }))

  expect(heading('Read')).toHaveFocus()
  expect(window.scrollTo).toHaveBeenCalledExactlyOnceWith(0, 0)
})

test('going back moves focus, but lets the browser restore the scrolling', async () => {
  const user = await openOverview()
  await user.click(screen.getByRole('link', { name: 'Read' }))
  vi.mocked(window.scrollTo).mockClear()

  await user.click(screen.getByRole('button', { name: 'Back' }))

  expect(heading('Today')).toHaveFocus()
  expect(window.scrollTo).not.toHaveBeenCalled()
})

test('names the app on the main page and in the title of every page', async () => {
  const user = await openOverview()
  expect(screen.getByRole('img', { name: 'Streakly' })).toBeInTheDocument()
  expect(document.title).toBe('Streakly')

  await user.click(screen.getByRole('link', { name: 'Read' }))

  expect(document.title).toBe('Read | Streakly')
})
