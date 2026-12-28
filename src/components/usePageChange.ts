import { useEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router'

/**
 * Does what a browser does by itself on a site with separate pages.
 *
 * Here a link only swaps the content, so without this the new page would open
 * at the old scroll position. Focus would be lost too, because the link that
 * was pressed is gone. Moving it to the heading gives keyboard users a place to
 * continue from, and makes a screen reader say which page has opened.
 */
export function usePageChange() {
  const { pathname } = useLocation()
  const navigationType = useNavigationType()
  const lastPathname = useRef(pathname)

  useEffect(() => {
    // Nothing has changed yet when the app first opens.
    if (lastPathname.current === pathname) return
    lastPathname.current = pathname

    // "POP" means Back or Forward. The browser then restores the scrolling, so
    // leave it alone and stop focus() from moving it as well.
    if (navigationType !== 'POP') window.scrollTo(0, 0)
    document.querySelector('h1')?.focus({ preventScroll: true })
  }, [pathname, navigationType])
}
