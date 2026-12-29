/**
 * Saves text as a file on the user's device. Nothing is sent anywhere: the
 * browser makes the file from memory.
 */
export function downloadFile(name: string, text: string, type: string): void {
  // A Blob is a file held in memory. This gives it a temporary address, which
  // the browser can download like any other.
  const address = URL.createObjectURL(new Blob([text], { type }))

  // There is no "save this file" function, so click a link that isn't on the
  // page. The download attribute saves the file instead of opening it.
  const link = document.createElement('a')
  link.href = address
  link.download = name
  link.click()

  // Free the memory, but only after the browser has had time to read the file.
  setTimeout(() => URL.revokeObjectURL(address), 10_000)
}
