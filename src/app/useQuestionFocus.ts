import { useEffect, useRef, type RefObject } from 'react'
import { findBox } from '../shared/focusBox'

/** Chrome refuses focus in the same frame the card is made visible, so it waits a moment. */
const FOCUS_DELAY_MS = 60

const FIRST = 'input, textarea, .ph-ask-choice, .ph-question .ph-button--primary'

/** She is typing somewhere (any box on the paper): a new card doesn't take the keyboard from her. */
const typing = () => !!document.activeElement?.matches('input, textarea, select, [contenteditable="true"]')

/**
 * Focus moves into the question once it is placed, unless she is typing (in its box or any other).
 * When the card goes away with nowhere for focus to go, it goes back to the box the card was about.
 */
export function useQuestionFocus(box: string | null, showing: boolean, placed: boolean, card: RefObject<HTMLElement | null>) {
  const last = useRef<string | null>(null)
  useEffect(() => {
    if (!showing) {
      if (last.current && (document.activeElement === document.body || !document.activeElement)) findBox(last.current)?.focus({ preventScroll: true })
      last.current = null
      return
    }
    last.current = box
    const root = card.current
    const busy = () => !!root?.contains(document.activeElement) || typing()
    if (!placed || !root || busy()) return
    const timer = setTimeout(() => { if (!busy()) root.querySelector<HTMLElement>(FIRST)?.focus({ preventScroll: true }) }, FOCUS_DELAY_MS)
    return () => clearTimeout(timer)
  }, [box, showing, placed, card])
}
