# Streak rules

These rules decide what every streak, shade and status in the app means. The
code in `src/domain/` implements them, and its tests check them. If a rule
changes, change it here first.

A habit's goal is either every day or 1 to 6 days a week. Everything up to
"Weekly goals" describes habits with a goal of every day. The words and the rules
about days apply to both.

## Words used here

- **Day**: a date on the calendar, written `YYYY-MM-DD`. It is never a timestamp
  or a 24-hour window.
- **Today**: the date in the user's local timezone right now.
- **Done**: a completion exists for that habit on that day. There is no "not
  done" record. A day without a completion is simply not done.
- **Run**: consecutive calendar days that are all done.

## Days

1. A saved day never changes, even if the user travels to another timezone.
2. Two days are consecutive when they are next to each other on the calendar.
   Clock changes make some days 23 or 25 hours long, and that makes no
   difference.
3. Days after today can't be marked. If one is present in the data, every
   calculation ignores it.
4. Days before the habit was created can be marked, and they count.
5. "Today" is always passed into a calculation. The streak functions never look
   at the clock themselves.

Rule 3 can matter when travelling west. Someone marks 28 December in Lagos, then
lands in New York where it is still 27 December. The saved 28 December stays
untouched, is ignored for a few hours, and counts again once it is 28 December
there.

## Current streak

| Today | Yesterday | Current streak              | Status  |
| ----- | --------- | --------------------------- | ------- |
| Done  | Either    | The run ending today        | Safe    |
| Not   | Done      | The run ending yesterday    | At risk |
| Not   | Not       | 0                           | None    |

"At risk" means the streak is still alive but will be lost if today ends without
a completion. The interface must say so in words, not only with colour.

## Longest streak

The longest run anywhere in the habit's history, up to and including today. A
single day that is not done ends a run. The current streak can also be the
longest one.

## Changing history

- The order in which days are marked doesn't matter. Marking yesterday after
  today joins the two into one run.
- Unmarking a day can shorten a run or split it in two.
- Both streaks are worked out from the completions every time and are never
  saved, so they can't disagree with the history.

## Shades

A done day is shaded by its position in its own run, counting from the run's
first day.

| Position in the run | Shade level  |
| ------------------- | ------------ |
| Not done            | 0 (neutral)  |
| Day 1               | 1 (lightest) |
| Days 2 to 3         | 2            |
| Days 4 to 6         | 3            |
| Day 7 onward        | 4 (darkest)  |

Positions count from the real start of the run, even when that is earlier than
the first day the heatmap shows.

Changing one day can change the shade of at most seven days: that day and the
six after it. Any later day in the run is at position 7 or beyond both before
and after the change, so it stays at level 4.

## Examples

Today is Monday 28 December 2026 in all of these.

| Done days (December)     | Current | Longest | Status  | Why                                    |
| ------------------------ | ------- | ------- | ------- | -------------------------------------- |
| None                     | 0       | 0       | None    | Nothing is done                        |
| 28                       | 1       | 1       | Safe    | One day is a streak of 1               |
| 26, 27, 28               | 3       | 3       | Safe    | The run ends today                     |
| 25, 26, 27               | 3       | 3       | At risk | The run ends yesterday                 |
| 24, 25, 26               | 0       | 3       | None    | Neither today nor yesterday is done    |
| 20, 21, 22, 23, 27, 28   | 2       | 4       | Safe    | The gap on 24 to 26 ends the first run |
| 28, then 27 marked later | 2       | 2       | Safe    | Marking order doesn't matter           |
| 27, 28, 29               | 2       | 2       | Safe    | 29 is in the future, so it is ignored  |

## Weekly goals

A weekly streak is counted in weeks, not days.

1. A week is seven days, starting on the day chosen in Settings.
2. A week **meets the goal** when at least that many of its days are done. Doing
   more than the goal doesn't carry over to another week.
3. A **run** is consecutive weeks that all met the goal.
4. The longest streak is the longest run. This week counts only once it has met
   the goal.
5. Goals aren't dated. Changing a goal, or the day that weeks start on, works out
   the whole history again.

### Current weekly streak

A day is **left** if it is in this week, isn't before today and isn't done yet.

| This week                                      | Current streak           | Status  |
| ---------------------------------------------- | ------------------------ | ------- |
| Has met the goal                               | The run ending this week | Safe    |
| Can still meet it                              | The run ending last week | Safe    |
| Can still meet it, but only using every day left, including today | The run ending last week | At risk |
| Has too few days left                          | 0                        | None    |

When the current streak would be 0, the status is always "None". There is nothing
to lose yet.

"At risk" therefore means the streak ends unless today is done. A weekly streak
can be safe on a day that isn't done, so the interface must show the two
separately.

### Weekly shades

A done day is shaded by its week's position in the run, using the same steps:
week 1, weeks 2 to 3, weeks 4 to 6, and week 7 onward.

- This week counts as the next one in the run for as long as it can still meet
  the goal.
- A done day in a week that missed the goal has the lightest shade. It was still
  done.

Changing one day can change the shades in at most seven weeks: its own and the
six after it.

### Weekly examples

The goal is 3 days a week, and weeks start on Monday. Mondays 14, 21 and 28
December 2026 each start a week. In all of these, 14, 16, 18, 21, 23 and 25
December are done, which makes two good weeks.

| Today              | Also done  | Current | Longest | Status  | Why                               |
| ------------------ | ---------- | ------- | ------- | ------- | --------------------------------- |
| Thu 31 December    | 28, 29, 30 | 3       | 3       | Safe    | This week has met the goal        |
| Thu 31 December    | 28         | 2       | 2       | Safe    | 2 more needed, 4 days left        |
| Fri 1 January 2027 | None       | 2       | 2       | At risk | 3 more needed, 3 days left        |
| Sat 2 January 2027 | None       | 0       | 2       | None    | 3 more needed, only 2 days left   |
