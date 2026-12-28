export type StorageErrorReason =
  | 'unavailable'
  | 'outdated'
  | 'full'
  | 'loadFailed'
  | 'saveFailed'

/** What the user is told. Each message says what happened and what to do. */
const messages: Record<StorageErrorReason, string> = {
  unavailable:
    'Your browser blocked this app from storing data, so habits can’t be loaded or saved. Try a normal window instead of a private one, or allow this site to store data in your browser settings.',
  outdated:
    'This tab is running an older version of the app. Reload the page to continue.',
  full: 'Your device is out of storage space, so the change wasn’t saved. Free up some space and try again.',
  loadFailed: 'Your habits couldn’t be loaded. Reload the page to try again.',
  saveFailed: 'The change wasn’t saved. Try again.',
}

/** A storage failure with a message that can be shown to the user. */
export class StorageError extends Error {
  readonly reason: StorageErrorReason

  constructor(reason: StorageErrorReason, cause: unknown) {
    // "cause" keeps the browser's own error, which helps when debugging.
    super(messages[reason], { cause })
    this.name = 'StorageError'
    this.reason = reason
  }
}

/**
 * Checks for one of the browser's own errors, which are told apart by name.
 *
 * JavaScript can throw anything, so this first makes sure there is a name to
 * read. It avoids "instanceof Error", which is false for an error created by
 * another window or by the simulated browser in the tests.
 */
export function hasErrorName(error: unknown, name: string): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    error.name === name
  )
}
