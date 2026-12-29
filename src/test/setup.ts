// Adds readable checks such as toBeInTheDocument() to Vitest's expect().
import '@testing-library/jest-dom/vitest'
// jsdom has no IndexedDB. This adds one that lives in memory.
import 'fake-indexeddb/auto'
import { cleanup } from '@testing-library/react'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, vi } from 'vitest'
import { readSettings, useSettings } from '../state/useSettings.ts'

// Give every test its own empty database.
beforeEach(() => {
  globalThis.indexedDB = new IDBFactory()
  // jsdom can't scroll. This records the calls instead.
  vi.stubGlobal('scrollTo', vi.fn())
})

afterEach(() => {
  // Remove whatever a test rendered, so the next test starts with an empty page.
  cleanup()
  // Forget any setting a test saved.
  localStorage.clear()
  // Undo any failures a test simulated.
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  // The settings store outlives each test, so put it back to the defaults.
  useSettings.setState(readSettings())
  document.documentElement.removeAttribute('data-theme')
})
