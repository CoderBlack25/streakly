import { expect, test } from 'vitest'
import type { CalendarDay } from './calendarDay.ts'
import type { Habit } from './habit.ts'
import { createHabitsCsv } from './habitsCsv.ts'

const read: Habit = {
  id: 'read',
  name: 'Read',
  createdOn: '2026-12-01',
  archived: false,
}

/** The lines of the file after its header, without the empty last one. */
function rowsOf(
  habits: Habit[],
  completedDays: ReadonlyMap<string, ReadonlySet<CalendarDay>> = new Map(),
): string[] {
  return createHabitsCsv(habits, completedDays).split('\r\n').slice(1, -1)
}

test('starts with the mark that tells Excel it is UTF-8, then the column names', () => {
  expect(createHabitsCsv([], new Map())).toBe(
    '\uFEFFhabit,goal,created_on,archived,completed_on\r\n',
  )
})

test('gives each completed day a row, oldest first', () => {
  // Marked in the opposite order.
  const days = new Set<CalendarDay>(['2026-12-28', '2026-12-27'])

  expect(createHabitsCsv([read], new Map([['read', days]]))).toBe(
    '\uFEFFhabit,goal,created_on,archived,completed_on\r\n' +
      'Read,daily,2026-12-01,no,2026-12-27\r\n' +
      'Read,daily,2026-12-01,no,2026-12-28\r\n',
  )
})

test('keeps a habit that has no completed days', () => {
  const walk: Habit = {
    id: 'walk',
    name: 'Walk',
    createdOn: '2026-12-01',
    archived: true,
    daysPerWeek: 3,
  }

  expect(rowsOf([walk])).toEqual(['Walk,3 per week,2026-12-01,yes,'])
  // Unmarking a habit's only day leaves an empty Set.
  expect(rowsOf([walk], new Map([['walk', new Set()]]))).toEqual([
    'Walk,3 per week,2026-12-01,yes,',
  ])
})

test('keeps the order of the habits, and gives each its own days', () => {
  const walk: Habit = { ...read, id: 'walk', name: 'Walk' }

  expect(
    rowsOf(
      [walk, read],
      new Map([
        ['read', new Set<CalendarDay>(['2026-12-02'])],
        ['walk', new Set<CalendarDay>(['2026-12-03'])],
      ]),
    ),
  ).toEqual([
    'Walk,daily,2026-12-01,no,2026-12-03',
    'Read,daily,2026-12-01,no,2026-12-02',
  ])
})

test.each([
  ['a comma and quotes', 'Read, "slowly"', '"Read, ""slowly"""'],
  ['quotes only', 'Read "slowly"', '"Read ""slowly"""'],
  ['a line break', 'Read\nslowly', '"Read\nslowly"'],
  ['accents and emoji', 'Café ☕', 'Café ☕'],
  // A spreadsheet would run these as formulas.
  ['a leading =', '=1+1', "'=1+1"],
  ['a leading +', '+1 mile', "'+1 mile"],
  ['a leading -', '-5 kg', "'-5 kg"],
  ['a leading @', '@home', "'@home"],
  ['a formula with a comma', '=SUM(1,2)', `"'=SUM(1,2)"`],
  ['a hyphen inside', 'Sit-ups', 'Sit-ups'],
])('writes a name with %s safely', (_, name, expected) => {
  expect(rowsOf([{ ...read, name }])).toEqual([
    `${expected},daily,2026-12-01,no,`,
  ])
})
