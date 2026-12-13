import { useEffect, useState, type RefObject } from 'react'

const PREFIX = 'page-'
/** Report as each tenth of a page comes into or out of view. */
const STEPS = Array.from({ length: 11 }, (_, i) => i / 10)

/** How much of a page shows: its visible height, or 1 when the browser gives no size; 0 when hidden. */
const visible = (e: IntersectionObserverEntry) => (e.isIntersecting ? Math.max(e.intersectionRect?.height ?? 1, 0.001) : 0)

/**
 * Which page (index into `ids`) shows most inside `root`, the desk. Pages are the
 * `#page-<id>` boxes; ones drawn later are watched as they appear. 0 until one shows.
 */
export function useCurrentPage(root: RefObject<HTMLElement | null>, ids: string[]): number {
  const [current, setCurrent] = useState<string | null>(null)
  const key = ids.join(' ')
  useEffect(() => {
    const box = root.current
    if (!box || typeof IntersectionObserver === 'undefined') return
    const order = key.split(' ')
    const shown = new Map<string, number>()
    const io = new IntersectionObserver(entries => {
      for (const e of entries) shown.set(e.target.id.slice(PREFIX.length), visible(e))
      // The page showing most; on a tie, the first of them.
      const best = order.reduce<string | null>((top, id) => ((shown.get(id) ?? 0) > (top ? shown.get(top) ?? 0 : 0) ? id : top), null)
      if (best) setCurrent(best)
    }, { root: box, threshold: STEPS })
    const watch = () => {
      for (const id of order) {
        const el = document.getElementById(PREFIX + id)
        if (el && box.contains(el)) io.observe(el)
      }
    }
    watch()
    const drawn = new MutationObserver(watch)
    drawn.observe(box, { childList: true, subtree: true })
    return () => { io.disconnect(); drawn.disconnect() }
  }, [root, key])
  return Math.max(0, current ? ids.indexOf(current) : 0)
}
