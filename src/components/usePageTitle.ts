import { useEffect } from 'react'

/** Also written in index.html, which shows it until the app has loaded. */
export const APP_NAME = 'Streakly'

/**
 * Sets the text on the browser tab, which also names the page in history. The
 * main page leaves out pageName and shows only the app's name.
 */
export function usePageTitle(pageName?: string) {
  useEffect(() => {
    document.title = pageName ? `${pageName} | ${APP_NAME}` : APP_NAME
  }, [pageName])
}
