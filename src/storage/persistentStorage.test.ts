import { expect, test, vi } from 'vitest'
import { requestPersistentStorage } from './persistentStorage.ts'

function stubStorage(storage: unknown) {
  vi.stubGlobal('navigator', { storage })
}

test.each([true, false])('reports the browser answer: %s', async (answer) => {
  stubStorage({ persist: () => Promise.resolve(answer) })

  expect(await requestPersistentStorage()).toBe(answer)
})

test('reports false when the browser does not support it', async () => {
  stubStorage(undefined)

  expect(await requestPersistentStorage()).toBe(false)
})

test('reports false instead of failing when the request is refused', async () => {
  stubStorage({ persist: () => Promise.reject(new TypeError('Refused')) })

  expect(await requestPersistentStorage()).toBe(false)
})
