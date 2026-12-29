import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { downloadFile } from './downloadFile.ts'

// jsdom has neither of these.
const createObjectURL = vi.fn<(blob: Blob) => string>(() => 'blob:file')
const revokeObjectURL = vi.fn()

beforeEach(() => {
  vi.useFakeTimers()
  URL.createObjectURL = createObjectURL as typeof URL.createObjectURL
  URL.revokeObjectURL = revokeObjectURL
})

afterEach(() => {
  vi.useRealTimers()
  Reflect.deleteProperty(URL, 'createObjectURL')
  Reflect.deleteProperty(URL, 'revokeObjectURL')
})

test('clicks a link to the file, then cleans up after itself', async () => {
  let clicked: { name: string; address: string } | undefined
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    clicked = { name: this.download, address: this.href }
  })

  downloadFile('habits.csv', '\uFEFFCafé', 'text/csv;charset=utf-8')

  expect(clicked).toEqual({ name: 'habits.csv', address: 'blob:file' })
  const blob = createObjectURL.mock.lastCall![0]
  expect(blob.type).toBe('text/csv;charset=utf-8')
  // The three bytes of the UTF-8 mark, "Caf", and two bytes for "é".
  expect(blob.size).toBe(8)

  // The browser may still be reading the file just after the click.
  expect(revokeObjectURL).not.toHaveBeenCalled()
  vi.runAllTimers()
  expect(revokeObjectURL).toHaveBeenCalledExactlyOnceWith('blob:file')
  expect(document.querySelector('a')).toBeNull()
})
