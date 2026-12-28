import { useEffect } from 'react'

/** Sets the text on the browser tab, which also names the page in history. */
export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = title
  }, [title])
}
