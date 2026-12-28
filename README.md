# Habit tracker

A web app for building daily habits. Each habit has a streak and a heatmap of the
last 12 months, so your consistency is something you can see.

Everything is stored in your own browser. There is no account and no server,
which also means that clearing this site's data deletes your history.

## Run it

You need [pnpm](https://pnpm.io) and Node.js 24.15 or later in the 24 line, or
26 and later.

| Command           | What it does                                  |
| ----------------- | --------------------------------------------- |
| `pnpm install`    | Install the dependencies                      |
| `pnpm dev`        | Start the app while you work on it            |
| `pnpm test`       | Run every test once                           |
| `pnpm test:watch` | Re-run tests as files change                  |
| `pnpm typecheck`  | Check the types                               |
| `pnpm lint`       | Check for likely mistakes, including UTC dates |
| `pnpm build`      | Check the types and build the production app  |

## How it is organised

| Folder          | What belongs there                                          |
| --------------- | ----------------------------------------------------------- |
| `src/domain/`   | Pure functions for dates, streaks, shades and the grid      |
| `src/storage/`  | Reading and writing IndexedDB                               |
| `src/state/`    | React state: loading, toggling, undoing a failed save, today |
| `src/features/` | The overview page, habit page and heatmap                   |
| `src/styles/`   | Colours, fonts and base styles                              |

The rules for streaks and shades are in [docs/streak-rules.md](docs/streak-rules.md).

Tests in `src/domain/` run in three timezones: Africa/Lagos, America/New_York and
Africa/Cairo. `vite.config.ts` explains why.
