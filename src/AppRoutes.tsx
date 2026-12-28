import { Route, Routes } from 'react-router'
import type { CalendarDay } from './domain/calendarDay.ts'
import { HabitPage } from './features/habit/HabitPage.tsx'
import { NotFoundPage } from './features/NotFoundPage.tsx'
import { OverviewPage } from './features/overview/OverviewPage.tsx'

/** Chooses the page for the current address. */
export function AppRoutes({ today }: { today: CalendarDay }) {
  return (
    <Routes>
      <Route path="/" element={<OverviewPage today={today} />} />
      {/* ":habitId" stands for any text there. HabitPage reads it. */}
      <Route path="/habits/:habitId" element={<HabitPage today={today} />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
