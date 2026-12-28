/**
 * Asks the browser not to delete this app's data when the device is low on
 * space. Without this, a browser may clear it without asking.
 *
 * It returns whether the browser agreed. It never fails, because the app works
 * either way. It is not a backup: clearing the site's data still deletes
 * everything.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    // TypeScript assumes this always exists, but browsers leave it out on
    // pages that aren't served over HTTPS.
    const storage = navigator.storage as StorageManager | undefined
    return (await storage?.persist()) ?? false
  } catch {
    return false
  }
}
