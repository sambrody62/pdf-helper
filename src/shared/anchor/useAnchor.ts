import { useLayoutEffect, useState, type RefObject } from 'react'
import { findBox } from '../focusBox'
import { roomy, viewOf, type Anchor } from './place'

export type { Anchor } from './place'

export interface AnchorRefs {
  /** The one scroller (`main.ph-desk`). */
  desk: RefObject<HTMLElement | null>
  /** The stage inside it that the card is placed in. */
  stage: RefObject<HTMLElement | null>
  /** The card's wrapper (`#active-question`). */
  card: RefObject<HTMLElement | null>
}

/** How long the paper takes to settle after a zoom, before the box is measured again. */
export const SETTLE_MS = 380

/** The card's full height, even while it is capped; its body is watched so opening help measures again. */
function cardHeight(card: HTMLElement, watch: ResizeObserver): number {
  const content = card.querySelector<HTMLElement>('.ph-question')
  const body = content?.querySelector('.ph-question__body')
  if (body) watch.observe(body)
  return content?.scrollHeight ?? card.offsetHeight
}

function measureNow(name: string, refs: AnchorRefs, watch: ResizeObserver): Anchor | null {
  const [desk, stage, card] = [refs.desk.current, refs.stage.current, refs.card.current]
  if (!desk || !stage || !card) return null
  const field = findBox(name)
  const sheet = field?.closest('.page-sheet') ?? null
  const dock = document.querySelector('.ph-controls .ph-dock')?.getBoundingClientRect() ?? null
  const d = desk.getBoundingClientRect()
  const boxes = { field: sheet ? field!.getBoundingClientRect() : null, sheet: sheet?.getBoundingClientRect() ?? null, stage: stage.getBoundingClientRect() }
  return roomy(boxes, viewOf(d, desk.clientWidth, dock), d, dock, cardHeight(card, watch), window.innerWidth)
}

const KEYS = ['left', 'top', 'width', 'maxHeight', 'place', 'pin', 'reach'] as const
/** The last anchor when nothing moved, so a measure that changes nothing draws nothing. */
const same = (was: Anchor | null, now: Anchor | null) => (was && now && KEYS.every(k => was[k] === now[k]) ? was : now)

/**
 * Where the open question's card goes beside its box (`name`; '' for a question with no box), kept up to date while the desk scrolls, the
 * window or screen keyboard resizes, the paper zooms or turns (the stage resizes), and the card's help opens.
 */
export function useAnchor(name: string | null, { desk: deskRef, stage, card }: AnchorRefs): Anchor | null {
  const [anchor, setAnchor] = useState<Anchor | null>(null)
  useLayoutEffect(() => {
    if (name === null) { setAnchor(null); return }
    const refs = { desk: deskRef, stage, card }
    const measure = () => {
      const now = measureNow(name, refs, watch)
      setAnchor(was => same(was, now))
    }
    const watch = new ResizeObserver(measure)
    measure()
    const desk = refs.desk.current
    if (refs.card.current) watch.observe(refs.card.current)
    if (refs.stage.current) watch.observe(refs.stage.current)
    const settled = setTimeout(measure, SETTLE_MS)
    desk?.addEventListener('scroll', measure, { passive: true })
    window.addEventListener('resize', measure)
    window.visualViewport?.addEventListener('resize', measure)
    return () => {
      watch.disconnect()
      clearTimeout(settled)
      desk?.removeEventListener('scroll', measure)
      window.removeEventListener('resize', measure)
      window.visualViewport?.removeEventListener('resize', measure)
    }
  }, [name, deskRef, stage, card])
  return anchor
}
