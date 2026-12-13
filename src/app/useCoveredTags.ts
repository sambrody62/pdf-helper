import { useLayoutEffect, type RefObject } from 'react'
import type { Anchor } from '../shared/anchor/useAnchor'

const overlaps = (a: DOMRect, b: DOMRect) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top

/**
 * While the question card is placed (`anchor`), a tag in the paper's margin that it overlaps is marked
 * `data-covered` (hidden by status.css), so the two never sit on top of each other. Measured again each time
 * the card moves and while the desk scrolls (the paper can scroll under a card held in view).
 */
export function useCoveredTags(anchor: Anchor | null, card: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const root = card.current
    if (!anchor || !root) return
    let hidden: HTMLElement[] = []
    const show = () => hidden.forEach(t => t.removeAttribute('data-covered'))
    const check = () => {
      show()
      const c = root.getBoundingClientRect()
      hidden = [...document.querySelectorAll<HTMLElement>('.fill-margin')].filter(t => overlaps(t.getBoundingClientRect(), c))
      hidden.forEach(t => t.setAttribute('data-covered', ''))
    }
    check()
    const desk = root.closest('.ph-desk')
    desk?.addEventListener('scroll', check, { passive: true })
    return () => { desk?.removeEventListener('scroll', check); show() }
  }, [anchor, card])
}
