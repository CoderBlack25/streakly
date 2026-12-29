import { expect, test } from 'vitest'
import { countUnits, describePosition, describeWeek } from './streakText.ts'

test.each([
  [0, 'day', '0 days'],
  [1, 'day', '1 day'],
  [1, 'week', '1 week'],
  [3, 'week', '3 weeks'],
] as const)('counts %i %s as "%s"', (count, unit, text) => {
  expect(countUnits(count, unit)).toBe(text)
})

test.each([
  [{ done: 2, goal: 3 }, '2 of 3 days this week'],
  [{ done: 0, goal: 1 }, '0 of 1 day this week'],
  [{ done: 3, goal: 3 }, 'Goal met: 3 days this week'],
  [{ done: 5, goal: 3 }, 'Goal met: 5 days this week'],
  [{ done: 1, goal: 1 }, 'Goal met: 1 day this week'],
] as const)('describes the week %o as "%s"', (thisWeek, text) => {
  expect(describeWeek(thisWeek)).toBe(text)
})

test.each([
  [3, 'day', 'Day 3 of a streak'],
  [3, 'week', 'Week 3 of a streak'],
  [0, 'week', 'Goal missed that week'],
] as const)('describes position %i in %ss as "%s"', (position, unit, text) => {
  expect(describePosition(position, unit)).toBe(text)
})
