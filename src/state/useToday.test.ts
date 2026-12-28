import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { useToday } from './useToday.ts'

const ONE_HOUR = 60 * 60 * 1000

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 28, 23, 59, 50))
})

afterEach(() => {
  vi.useRealTimers()
})

test('changes at midnight while the app stays open', () => {
  const { result } = renderHook(() => useToday())
  expect(result.current).toBe('2026-12-28')

  act(() => vi.advanceTimersByTime(9_000))
  expect(result.current).toBe('2026-12-28')

  act(() => vi.advanceTimersByTime(1_000))
  expect(result.current).toBe('2026-12-29')
})

test('keeps changing on the nights after that', () => {
  const { result } = renderHook(() => useToday())

  act(() => vi.advanceTimersByTime(25 * ONE_HOUR))

  expect(result.current).toBe('2026-12-30')
})

// Setting the clock without running timers is what a sleeping laptop looks
// like: time has passed, but the midnight timer never fired.
test.each([
  {
    name: 'the tab is shown again',
    wake: () => document.dispatchEvent(new Event('visibilitychange')),
  },
  {
    name: 'the window gets focus',
    wake: () => window.dispatchEvent(new Event('focus')),
  },
])('catches up after sleeping when $name', ({ wake }) => {
  const { result } = renderHook(() => useToday())
  vi.setSystemTime(new Date(2026, 11, 31, 8, 0))

  act(() => {
    wake()
  })

  expect(result.current).toBe('2026-12-31')
})

test('stops its timer when it is no longer used', () => {
  const { unmount } = renderHook(() => useToday())
  unmount()

  expect(vi.getTimerCount()).toBe(0)
})
