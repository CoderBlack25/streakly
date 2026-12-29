# Version 2 design

Three features that version 1 left out: dark mode, weekly goals and CSV export.

**Why:** some habits aren't daily, some people prefer a dark screen, and people
should be able to take their history with them. The purpose stays the same:
visual proof of consistency that makes skipping feel costly.

**Not included:** reminders (left out by choice), importing a CSV file, monthly
goals, and a different goal for each period of a habit's history.

## Settings page

A new page at `/settings`, linked from the main page. It holds the theme, the
week start and the CSV export. The week start moves here from the habit page,
because it now affects weekly streaks as well as the heatmap.

Both settings are saved in `localStorage`, as the week start already is.

## Dark mode

- Three choices: Match my device (the default), Light and Dark.
- "Match my device" follows the device while the app is open.
- The page never flashes the wrong theme while it opens.
- In the dark theme longer streaks get brighter, not darker, so they still stand
  out most from the page. The logo turns white.
- In high-contrast mode the device's own colors win, whatever was chosen here.

| Name           | Light     | Dark      |
| -------------- | --------- | --------- |
| page           | `#f7f9fa` | `#0e191e` |
| surface        | `#ffffff` | `#16252c` |
| text           | `#13262e` | `#e8f0f3` |
| text-muted     | `#51656e` | `#a4b7bf` |
| line           | `#c9d4d9` | `#3a4e57` |
| day-empty      | `#e6ecef` | `#1f3038` |
| day-1          | `#588ea0` | `#4a8397` |
| day-2          | `#3a788d` | `#6ca9bc` |
| day-3          | `#1d586d` | `#9acddb` |
| day-4          | `#0a3342` | `#daf3f9` |
| action, focus  | `#1d586d` | `#8cc6d7` |
| action-hover   | `#0a3342` | `#bfe3ec` |
| on-action      | `#ffffff` | `#0e191e` |
| risk           | `#8f4a00` | `#f0b26a` |
| risk-surface   | `#fbf0e2` | `#35260f` |
| error          | `#a3262a` | `#ff9d9d` |

Text has a contrast of at least 4.5 to 1 in both themes, and a done day at least
3 to 1 against an empty day.

## Weekly goals

A habit's goal is either "Every day" or 1 to 6 days a week. Existing habits stay
"Every day" without any change to the saved data.

- A week **meets the goal** when at least that many of its days are done.
- A weekly streak is a run of consecutive weeks that met the goal, counted in
  weeks.
- This week can add to the streak as soon as it meets the goal. Until then the
  streak from last week stays alive for as long as the goal can still be reached.
- **At risk** means today isn't done, and every day left in the week, including
  today, is needed.
- When too few days are left, the current streak is 0.
- The longest streak counts only weeks that met the goal.
- Weeks start on the day chosen in Settings. Changing it regroups the days, so it
  can change weekly streaks. The setting says so.
- Changing a goal recalculates the whole history with the new goal. The edit form
  says so. Streaks are still never saved.
- Future days are ignored and days before the habit was created count, as before.

**Shades:** a done day is shaded by its week's place in the streak: week 1, weeks
2 to 3, weeks 4 to 6, week 7 onward. This week counts as the next one while its
goal can still be reached. A done day in a week that missed the goal gets the
lightest shade.

**On screen:** progress such as "2 of 3 days this week", or "Goal met: 4 days this
week", replaces "Done today".
The toggle still marks today. The big number reads "week streak".

### Examples

The goal is 3 days a week and weeks start on Monday. Monday 14, 21 and 28
December 2026 each start a week. "Two good weeks" means 14, 16, 18, 21, 23 and 25
December are done.

| Today          | Also done    | Current | Longest | Status  | Why                                   |
| -------------- | ------------ | ------- | ------- | ------- | ------------------------------------- |
| Thu 31 Dec     | 28, 29, 30   | 3       | 3       | Safe    | This week already met the goal        |
| Thu 31 Dec     | 28           | 2       | 2       | Safe    | 2 more needed and 4 days left         |
| Fri 1 Jan 2027 | Nothing      | 2       | 2       | At risk | 3 more needed and 3 days left         |
| Sat 2 Jan 2027 | Nothing      | 0       | 2       | None    | 3 more needed and only 2 days left    |

## CSV export

One button in Settings downloads `streakly-YYYY-MM-DD.csv`, named after today.

- Columns: `habit`, `goal`, `created_on`, `archived`, `completed_on`.
- One row for each completed day, for active and archived habits. A habit with no
  completed days gets one row with an empty `completed_on`, so it isn't lost.
- `goal` is `daily` or, for example, `3 per week`. `archived` is `yes` or `no`.
- It opens correctly in Excel, including names with accents, commas, quotes or
  emoji.
- A name that starts with `=`, `+`, `-` or `@` gets an apostrophe in front, so a
  spreadsheet shows it as text and doesn't run it as a formula.

## Approaches considered

| Decision       | Chosen                                 | Also considered                                                                               |
| -------------- | -------------------------------------- | --------------------------------------------------------------------------------------------- |
| Theme colors   | CSS `light-dark()` in one list         | A second list of colors for the dark theme: works in older browsers, but the lists can drift  |
| Saving a goal  | An optional field on the habit         | A new store of goals with dates: keeps old goals, but is far more to build and explain        |
| Weekly streaks | A separate function with the same result shape | Extending the daily function: mixes two sets of rules in the code that must be right  |
| Making the CSV | Our own small function                 | A library: more to download for about 30 lines of work                                        |

Browsers have supported `light-dark()` since about mid-2024. Vite's build should
convert it for older ones, which task 2 of the plan checks.
