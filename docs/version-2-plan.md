# Version 2 plan

> **For agentic workers:** use superpowers:executing-plans to work through this
> plan task by task. Steps use checkboxes (`- [ ]`) for tracking.

**Goal:** add dark mode, weekly goals and CSV export to Streakly.

**Architecture:** rules stay in pure functions in `src/domain/`. Weekly streaks
get their own function that returns the same shape as daily ones, so the pages
and the heatmap can show either. Settings move into one small Zustand store.

**Spec:** [version-2-design.md](version-2-design.md)

## Rules for every task

- Everything in the original spec still applies: strict TypeScript, calendar days
  only, `today` passed in as an argument, streaks never saved, never color alone.
- No new packages. The database stays at version 1 and keeps its name.
- Write each test first and see it fail for the expected reason.
- A task is finished when all of these pass: `pnpm test`, `pnpm lint`,
  `pnpm build`, and a check in a real browser.
- Use American spelling in new text, to match the recent edits to the README.
- Stop for review after tasks 2, 4 and 5, with a suggested commit message.
  Commit and push only when asked.

## Things most likely to go wrong

1. **A habit saved by version 1 has no goal.** It must behave as "Every day".
   Tested in task 3.
2. **A weekly goal is met but today isn't done.** The toggle must show today as
   not done, although the streak is safe. Tested in task 4.
3. **Renaming, archiving or restoring a weekly habit** must keep its goal. Tested
   in task 4.
4. **Dark is chosen on a device using a light high-contrast theme.** The logo must
   not turn white on white. Checked in the browser in task 2.
5. **A saved setting is damaged or storage is blocked.** The app must open with
   the defaults. Tested in task 1.

## Files

| File                                       | Purpose                                      | Task |
| ------------------------------------------ | -------------------------------------------- | ---- |
| `src/state/useSettings.ts` (new)           | Theme and week start, saved between visits   | 1, 2 |
| `src/features/settings/SettingsPage.tsx` (new) | The page at `/settings`                  | 1    |
| `src/components/RadioGroup.tsx` (new)      | A named group of radio buttons               | 1    |
| `src/state/useWeekStart.ts` (removed)      | Replaced by `useSettings.ts`                 | 1    |
| `src/features/habit/WeekStartSetting.tsx` (removed) | Replaced by the Settings page       | 1    |
| `src/styles/tokens.css`, `index.html`      | Dark colors, and choosing them before the page shows | 2 |
| `src/domain/weeklyStreaks.ts` (new)        | The weekly rules                             | 3    |
| `src/domain/habitStreaks.ts` (new)         | Chooses the daily or weekly rules for a habit | 3   |
| `src/domain/streakText.ts` (new)           | Streaks in words                             | 4    |
| `src/features/overview/HabitForm.tsx`      | `HabitNameForm.tsx` renamed, with a goal     | 4    |
| `src/domain/habitsCsv.ts` (new)            | Turns habits into CSV text                   | 5    |
| `src/features/settings/downloadFile.ts` (new) | Hands a file to the browser               | 5    |

---

## Task 1: Settings page

**Provides:**

```ts
// src/state/useSettings.ts
export type Theme = 'device' | 'light' | 'dark'
export interface Settings { theme: Theme; weekStart: WeekStart }
export function readSettings(): Settings // from localStorage, with defaults
export const useSettings // Zustand: Settings & { setTheme, setWeekStart }
```

Keys in `localStorage`: `theme`, and `week-start` as now, so a saved choice stays.

- [x] **Write failing tests** in `src/state/useSettings.test.ts`:
  - with nothing saved, `readSettings()` is `{ theme: 'device', weekStart: 'monday' }`
  - with `theme` = `purple` and `week-start` = `friday`, it is the same
  - when `Storage.prototype.getItem` throws, it is the same
  - `setWeekStart('sunday')` changes the store and saves `sunday`
  - when `Storage.prototype.setItem` throws, the store still changes
- [x] **Write failing tests** in `src/features/settings/SettingsPage.test.tsx`,
  through `AppRoutes`:
  - the link "Settings" on the main page opens a page with the heading "Settings",
    which gets focus, and the title `Settings | Streakly`
  - choosing "Sunday", then opening a habit, puts Monday 28 December 2026 in the
    second row of the heatmap
- [x] **Run them:** `pnpm vitest run --project app settings`. They fail because
  the files don't exist.
- [x] **Build it.** Reset the store from `readSettings()` after each test in
  `src/test/setup.ts`, after `localStorage.clear()`. Remove the two old files, and
  replace the two week-start tests in `HabitPage.test.tsx` with the ones above.
- [x] **Run all checks.**

## Task 2: Dark mode

**Uses:** `Theme` and `useSettings` from task 1.

- [x] **Write failing tests:**
  - `setTheme('dark')` saves `dark` and sets `data-theme="dark"` on `<html>`;
    `setTheme('device')` removes the attribute
  - the Settings page has a "Theme" group with "Match my device" (checked), "Light"
    and "Dark"
- [x] **Run them** and see them fail on the missing group and attribute.
- [x] **Build it:**
  - `tokens.css`: each color becomes `light-dark(<light>, <dark>)`, with the values
    in the design. Add `--color-action-hover` and use it in
    `.button-primary:hover`, which now borrows a heatmap color.
  - `global.css`: `color-scheme: light dark` on `:root`, `light` for
    `[data-theme='light']` and `dark` for `[data-theme='dark']`.
  - `index.html`: a short script in `<head>` sets `data-theme` from `localStorage`
    before anything is drawn, inside `try`, accepting only `light` and `dark`.
  - `overview.module.css`: the white logo filter applies when the device is dark
    and Light isn't chosen, or when Dark is chosen and
    `(forced-colors: none)`. The high-contrast rule stays.
- [x] **Check in the browser,** with `pnpm dev` and again with the built app: all
  six combinations of device theme and choice, both pages, focus rings, the error
  message, no light flash on reload, and light and dark high contrast.
- [x] **Run all checks. Stop for review.**
  Suggested message: `Add settings page and dark mode`

## Task 3: Weekly streak rules

**Provides:**

```ts
// src/domain/habit.ts
export type WeeklyGoal = 1 | 2 | 3 | 4 | 5 | 6
// added to Habit: daysPerWeek?: WeeklyGoal   (missing means every day)

// src/domain/streaks.ts, added to Streaks
unit: 'day' | 'week'
isDoneToday: boolean
thisWeek?: { done: number; goal: WeeklyGoal } // weekly habits only
export function dayShade(positions: Streaks['positions'], day: CalendarDay): ShadeLevel

// src/domain/weeklyStreaks.ts
export function calculateWeeklyStreaks(
  completedDays: Iterable<CalendarDay>, today: CalendarDay,
  goal: WeeklyGoal, weekStart: WeekStart): Streaks

// src/domain/habitStreaks.ts
export function calculateHabitStreaks(
  daysPerWeek: WeeklyGoal | undefined, completedDays: Iterable<CalendarDay>,
  today: CalendarDay, weekStart: WeekStart): Streaks
```

For weekly habits, `positions` holds the week's place in its streak for each done
day, and 0 in a week that missed the goal. `status` is `safe` when today isn't
needed. `dayShade` gives 0 for a day that isn't done, and at least 1 for one that
is.

- [x] **Add the weekly rules and examples** to `docs/streak-rules.md`, from the
  design.
- [x] **Write failing tests** in `src/domain/weeklyStreaks.test.ts`, which run in
  all three timezones. Goal 3 and Monday unless stated:
  - the four examples in the design
  - no completions: 0, 0, `none`
  - days marked in any order, and twice, give the same result
  - future days in this week don't count towards its goal
  - a missed week between two good ones: current 1, longest 1 with only this
    week's goal met
  - today done, but too few days left: current 0. Example: only Sat 2 Jan 2027
    done, today is that Saturday
  - today done and every remaining day needed: `safe`, not `atRisk`
  - goal 2, done 26 and 27 December, today Thu 31 December: longest is 1 with
    Monday weeks and 0 with Sunday weeks
  - weeks that contain each clock change in New York and Cairo, and the leap day
    in 2028, continue a streak
  - `positions`: 3 good weeks give 1, 2 and 3; a missed past week gives 0; this
    week, not met yet, gives 4
  - unmarking one day of a 10-week streak changes shades only in its own week and
    the six after it
- [x] **Write failing tests** for `calculateHabitStreaks`: `undefined` gives the
  same result as `calculateStreaks`, and 3 the same as `calculateWeeklyStreaks`.
- [x] **Run them:** `pnpm vitest run src/domain`.
- [x] **Build it.** Count done days for each week, keyed by the week's first day
  from date-fns `startOfWeek`. Then:

  ```
  daysLeft  = days after today in this week, plus 1 if today isn't done
  isMet     = done this week >= goal
  canMeet   = done this week + daysLeft >= goal
  previous  = place of last week in its run, or 0 if it missed the goal
  current   = isMet ? previous + 1 : canMeet ? previous : 0
  status    = current is 0 ? none
            : not isMet, today not done, done + daysLeft equals goal ? atRisk
            : safe
  ```

- [x] **Run all checks.**

## Task 4: Weekly goals on screen

**Uses:** everything from task 3, and `weekStart` from `useSettings`.

**Provides:** in `src/domain/streakText.ts`

```ts
export function countUnits(count: number, unit: Streaks['unit']): string
// "1 day", "3 weeks"
export function describeWeek(thisWeek: { done: number; goal: WeeklyGoal }): string
// "2 of 3 days this week", "0 of 1 day this week", "Goal met: 4 days this week"
export function describePosition(position: number, unit: Streaks['unit']): string
// "Day 3 of a streak", "Week 3 of a streak", or "Goal missed that week" for 0
```

- [x] **Write failing tests** for the text above, and in the page tests:
  - adding a habit with the goal "3 days a week" saves `daysPerWeek: 3`; adding one
    without touching the goal saves no `daysPerWeek`
  - after adding, the goal goes back to "Every day"
  - editing opens on the saved goal. Changing it shows "This recalculates past
    streaks too." and saves it. Going back to "Every day" removes the goal
  - renaming, archiving and restoring keep `daysPerWeek`
  - a weekly habit that met its goal without today shows "Goal met: 3 days this
    week", and its toggle has `aria-pressed="false"`
  - at risk, the main page reads "At risk: 0 of 3 days this week"
  - the habit page reads "2 week streak" and "Longest: 2 weeks", its history
    "Week 2 of a streak", and its legend "Weeks 2 to 3"
  - marking the day that meets the goal updates the heatmap and the streak in one
    render
  - changing the week start in Settings changes a weekly streak on both pages
- [x] **Run them** and see them fail.
- [x] **Build it.** The goal is a native `<select>` labeled "Goal", with "Every
  day", "1 day a week" and so on up to "6 days a week". Replace
  `status === 'safe'` with `isDoneToday` wherever it means today is done
  (`HabitRow.tsx`, `HabitPage.tsx`). Pass `weekStart` to `HabitRow` as a prop, so
  `memo()` keeps working. Add to the week start setting: "Also decides which days
  count together for weekly goals."
- [x] **Check in the browser:** keyboard only, 375px wide, 320px with 200% text,
  both themes.
- [x] **Run all checks. Stop for review.**
  Suggested message: `Add weekly goals`

## Task 5: CSV export

**Provides:**

```ts
// src/domain/habitsCsv.ts
export function createHabitsCsv(
  habits: readonly Habit[],
  completedDays: ReadonlyMap<string, ReadonlySet<CalendarDay>>): string

// src/features/settings/downloadFile.ts
export function downloadFile(name: string, text: string, type: string): void
```

- [x] **Write failing tests** in `src/domain/habitsCsv.test.ts`:
  - the text starts with the mark `\uFEFF`, which tells Excel it is UTF-8, then
    `habit,goal,created_on,archived,completed_on`, with lines ending in `\r\n`
  - a daily habit done on 28 and 27 December gives two rows, oldest first:
    `Read,daily,2026-12-01,no,2026-12-27` and the same for the 28th
  - an archived habit with goal 3 and no completions gives
    `Walk,3 per week,2026-12-01,yes,`
  - the name `Read, "slowly"` becomes `"Read, ""slowly"""`
  - names starting with `=`, `+`, `-` and `@` get an apostrophe in front
- [x] **Write failing tests** for the Settings page:
  - "Download CSV" calls `downloadFile` with `streakly-2026-12-28.csv`, and a status
    message says "Downloaded streakly-2026-12-28.csv."
  - with no habits it says "There is nothing to export yet." and shows no button
  - when habits can't be loaded, it shows the usual message and "Try again", and
    the other settings still work
- [x] **Run them** and see them fail.
- [x] **Build it.** `downloadFile` makes a Blob, clicks a temporary link with
  `download`, and then releases the Blob's address.
- [x] **Check in the browser** that the file downloads and has the right contents.
- [x] **Update the README** with the new features and `src/features/settings/`.
- [x] **Run all checks. Stop for review.**
  Suggested message: `Add CSV export`
