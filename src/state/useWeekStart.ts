import { useState } from 'react'
import type { WeekStart } from '../domain/heatmapGrid.ts'

const STORAGE_KEY = 'week-start'

/**
 * The day that heatmap weeks start on, remembered between visits.
 *
 * It uses localStorage, not IndexedDB, because it is one small setting and
 * localStorage can be read at once. The heatmap never has to be drawn with the
 * wrong setting first.
 */
export function useWeekStart(): [WeekStart, (weekStart: WeekStart) => void] {
  const [weekStart, setWeekStart] = useState(readWeekStart)

  function changeWeekStart(newWeekStart: WeekStart) {
    setWeekStart(newWeekStart)
    try {
      localStorage.setItem(STORAGE_KEY, newWeekStart)
    } catch {
      // Storage is blocked or full. The choice still works until the page is
      // closed, and it isn't worth interrupting anyone over.
    }
  }

  return [weekStart, changeWeekStart]
}

function readWeekStart(): WeekStart {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'sunday' ? 'sunday' : 'monday'
  } catch {
    return 'monday'
  }
}
