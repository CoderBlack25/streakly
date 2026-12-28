import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

/*
 * Date bugs often appear in only some parts of the world, so every test in
 * src/domain runs once in each of these timezones:
 *
 * - Africa/Lagos:     always UTC+1, the clocks never change.
 * - America/New_York: the clocks change at 2 AM, giving 23 and 25 hour days.
 * - Africa/Cairo:     the clocks change at midnight, so one day a year has no
 *                     00:00 at all. This catches code that assumes it does.
 */
const timezones = ['Africa/Lagos', 'America/New_York', 'Africa/Cairo']

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    // Node only applies a changed TZ in a real process, not in a worker thread,
    // so tests must run in child processes ("forks").
    pool: 'forks',
    projects: [
      // Components and storage: these need a simulated browser (jsdom).
      {
        extends: true,
        test: {
          name: 'app',
          environment: 'jsdom',
          include: ['src/**/*.test.{ts,tsx}'],
          exclude: ['src/domain/**'],
          setupFiles: ['src/test/setup.ts'],
        },
      },
      // Pure date, streak and grid functions: no browser, one run per timezone.
      ...timezones.map((timezone) => ({
        extends: true as const,
        test: {
          name: timezone,
          environment: 'node',
          include: ['src/domain/**/*.test.ts'],
          env: { TZ: timezone },
        },
      })),
    ],
  },
})
