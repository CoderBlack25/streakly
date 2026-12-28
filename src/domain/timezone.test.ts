import { expect, test } from 'vitest'

/*
 * This guards the other date tests. If the timezone setting in vite.config.ts
 * ever stopped working, they would all quietly run in this computer's own
 * timezone and could pass without proving anything.
 *
 * getTimezoneOffset() returns minutes *behind* UTC, so UTC+1 is -60.
 */
const expectedOffsets = new Map([
  ['Africa/Lagos', { january: -60, july: -60 }],
  ['America/New_York', { january: 300, july: 240 }],
  ['Africa/Cairo', { january: -120, july: -180 }],
])

test('runs in the timezone this test project asked for', () => {
  const timezone = process.env.TZ ?? 'not set'

  expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(timezone)
  expect({
    january: new Date(2026, 0, 15).getTimezoneOffset(),
    july: new Date(2026, 6, 15).getTimezoneOffset(),
  }).toEqual(expectedOffsets.get(timezone))
})
