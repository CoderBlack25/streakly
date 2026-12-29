import { describe, expect, test, vi } from 'vitest'
import indexHtml from '../../index.html?raw'
import { readSettings, useSettings } from './useSettings.ts'

const defaults = { theme: 'device', weekStart: 'monday' }

describe('reading saved settings', () => {
  test('uses the defaults when nothing is saved', () => {
    expect(readSettings()).toEqual(defaults)
  })

  test('uses what was saved', () => {
    localStorage.setItem('theme', 'dark')
    localStorage.setItem('week-start', 'sunday')

    expect(readSettings()).toEqual({ theme: 'dark', weekStart: 'sunday' })
  })

  test('ignores saved values it does not know', () => {
    localStorage.setItem('theme', 'purple')
    localStorage.setItem('week-start', 'friday')

    expect(readSettings()).toEqual(defaults)
  })

  test('uses the defaults when the browser blocks storage', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError')
    })

    expect(readSettings()).toEqual(defaults)
  })
})

describe('changing the week start', () => {
  test('is saved for the next visit', () => {
    useSettings.getState().setWeekStart('sunday')

    expect(useSettings.getState().weekStart).toBe('sunday')
    expect(readSettings().weekStart).toBe('sunday')
  })

  test('still works for this visit when it cannot be saved', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Full', 'QuotaExceededError')
    })

    useSettings.getState().setWeekStart('sunday')

    expect(useSettings.getState().weekStart).toBe('sunday')
  })
})

const shownTheme = () => document.documentElement.getAttribute('data-theme')

describe('changing the theme', () => {
  test('shows it at once and saves it', () => {
    useSettings.getState().setTheme('dark')

    expect(shownTheme()).toBe('dark')
    expect(useSettings.getState().theme).toBe('dark')
    expect(readSettings().theme).toBe('dark')
  })

  test('goes back to following the device', () => {
    useSettings.getState().setTheme('dark')
    useSettings.getState().setTheme('device')

    // Without the attribute, the CSS follows the device.
    expect(shownTheme()).toBeNull()
    expect(readSettings().theme).toBe('device')
  })
})

describe('the script in index.html that sets the theme before the page shows', () => {
  function runScript() {
    const page = new DOMParser().parseFromString(indexHtml, 'text/html')
    const script = page.querySelector('head script:not([src])')?.textContent
    if (!script) throw new Error('No script found')
    new Function(script)()
  }

  test.each(['light', 'dark'] as const)('uses a saved %s theme', (theme) => {
    // Saved by the store, so this fails if the two use different keys.
    useSettings.getState().setTheme(theme)
    document.documentElement.removeAttribute('data-theme')

    runScript()

    expect(shownTheme()).toBe(theme)
  })

  test.each([null, 'device', 'purple'])('follows the device for %s', (saved) => {
    if (saved !== null) localStorage.setItem('theme', saved)

    runScript()

    expect(shownTheme()).toBeNull()
  })

  test('does not stop the app when the browser blocks storage', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError')
    })

    expect(runScript).not.toThrow()
    expect(shownTheme()).toBeNull()
  })
})
