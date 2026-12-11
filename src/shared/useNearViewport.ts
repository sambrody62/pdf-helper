import { useEffect, useState, type RefObject } from 'react'

/**
 * True while `ref` is within `margin` of what `rootRef` (the scroll box) shows.
 * The scroll box must be the root: with the window as root the margin is cut
 * off at the scroll box's edge, so pages would only draw once on screen.
 */
export function useNearViewport(
  ref: RefObject<Element | null>,
  rootRef: RefObject<Element | null>,
  margin = '1000px 0px',
): boolean {
  const [near, setNear] = useState(typeof IntersectionObserver === 'undefined')

  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(entries => {
      for (const e of entries) if (e.target === el) setNear(e.isIntersecting)
    }, { root: rootRef.current, rootMargin: margin })
    io.observe(el)
    return () => io.disconnect()
  }, [ref, rootRef, margin])

  return near
}
