import { create } from 'zustand'
import type { WeekStart } from '../domain/heatmapGrid.ts'

/** "device" follows the light or dark setting of the phone or computer. */
export type Theme = 'device' | 'light' | 'dark'

export interface Settings {
  theme: Theme
  /** The day that weeks start on, everywhere in the app. */
  weekStart: WeekStart
}

interface SettingsStore extends Settings {
  setTheme(theme: Theme): void
  setWeekStart(weekStart: WeekStart): void
}

// index.html reads this too, before this file has loaded.
const THEME_KEY = 'theme'
const WEEK_START_KEY = 'week-start'

/**
 * The user's settings, shared by the whole app and remembered between visits.
 *
 * They are saved in localStorage, not IndexedDB, because they are small and
 * localStorage can be read at once. No page ever has to be drawn with the wrong
 * setting first.
 */
export const useSettings = create<SettingsStore>()((set) => ({
  ...readSettings(),
  setTheme(theme) {
    set({ theme })
    showTheme(theme)
    save(THEME_KEY, theme)
  },
  setWeekStart(weekStart) {
    set({ weekStart })
    save(WEEK_START_KEY, weekStart)
  },
}))

/** Anything missing, unknown or unreadable becomes the default. */
export function readSettings(): Settings {
  const theme = read(THEME_KEY)
  return {
    theme: theme === 'light' || theme === 'dark' ? theme : 'device',
    weekStart: read(WEEK_START_KEY) === 'sunday' ? 'sunday' : 'monday',
  }
}

/** The colors are chosen in CSS, which looks for this attribute on <html>. */
function showTheme(theme: Theme) {
  if (theme === 'device') {
    document.documentElement.removeAttribute('data-theme')
  } else {
    document.documentElement.setAttribute('data-theme', theme)
  }
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    // Some browsers throw an error here when the user has blocked storage.
    return null
  }
}

function save(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Storage is blocked or full. The choice still works until the page is
    // closed, and it isn't worth interrupting anyone over.
  }
}
