import type { CalendarDay } from './calendarDay.ts'
import type { Habit } from './habit.ts'

const columns = ['habit', 'goal', 'created_on', 'archived', 'completed_on']

/**
 * Excel reads a CSV file as an older kind of text unless it starts with this
 * invisible mark. Without it, "Café" would turn into "CafÃ©".
 */
const UTF8_MARK = '\uFEFF'

/**
 * Writes the whole history as a table, for opening in a spreadsheet. There is a
 * row for each completed day, and one for a habit that has none yet.
 */
export function createHabitsCsv(
  habits: readonly Habit[],
  completedDays: ReadonlyMap<string, ReadonlySet<CalendarDay>>,
): string {
  const rows = habits.flatMap((habit) => {
    const details = [
      protectFromFormulas(habit.name),
      habit.daysPerWeek === undefined ? 'daily' : `${habit.daysPerWeek} per week`,
      habit.createdOn,
      habit.archived ? 'yes' : 'no',
    ]
    // YYYY-MM-DD sorts correctly as plain text.
    const days: string[] = [...(completedDays.get(habit.id) ?? [])].sort()
    // An empty last column keeps a habit that would otherwise have no rows.
    return (days.length > 0 ? days : ['']).map((day) => [...details, day])
  })

  const lines = [columns, ...rows].map((row) => row.map(quote).join(','))
  // The CSV standard ends every line with these two characters.
  return UTF8_MARK + lines.map((line) => `${line}\r\n`).join('')
}

/**
 * A spreadsheet runs text that starts with one of these characters as a formula.
 * An apostrophe in front makes it plain text.
 */
function protectFromFormulas(text: string): string {
  return /^[=+\-@]/.test(text) ? `'${text}` : text
}

/**
 * Commas, quotes and line breaks have a meaning in CSV. A value containing one
 * goes inside quotes, and each quote within it is written twice.
 */
function quote(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value
}
