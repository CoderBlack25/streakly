# Streakly

A web app for building habits. Each habit has a streak and a heatmap of the last
12 months, so your consistency is something you can see.

- A habit is for every day, or for 1 to 6 days a week. Weekly goals have streaks
  counted in weeks.
- The theme can be light, dark or the same as your device.
- Your whole history can be downloaded as a CSV file, from Settings.

Everything is stored in your own browser. There is no account and no server,
which also means that clearing this site's data deletes your history. The CSV file
is a copy to keep or analyze. The app can't load it back in.

## Run it

You need [pnpm](https://pnpm.io) and Node.js 24.15 or later in the 24 line, or
26 and later.

| Command           | What it does                                   |
| ----------------- | ---------------------------------------------- |
| `pnpm install`    | Install the dependencies                       |
| `pnpm dev`        | Start the app while you work on it             |
| `pnpm test`       | Run every test once                            |
| `pnpm test:watch` | Re-run tests as files change                   |
| `pnpm typecheck`  | Check the types                                |
| `pnpm lint`       | Check for likely mistakes, including UTC dates |
| `pnpm build`      | Check the types and build the production app   |

## How it is organized

| Folder          | What belongs there                                           |
| --------------- | ------------------------------------------------------------ |
| `src/domain/`   | Pure functions for dates, streaks, the grid and the CSV file |
| `src/storage/`  | Reading and writing IndexedDB                                |
| `src/state/`    | React state: loading, toggling, undoing a failed save, today |
| `src/features/` | The overview page, habit page, heatmap and settings          |
| `src/styles/`   | Colors, fonts and base styles                                |

The rules for streaks and shades are in [docs/streak-rules.md](docs/streak-rules.md).

Tests in `src/domain/` run in three timezones: Africa/Lagos, America/New_York and
Africa/Cairo. `vite.config.ts` explains why.
