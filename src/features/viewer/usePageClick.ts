import type { MouseEvent } from 'react'
import { useDoc } from '../../shared/DocContext'
import { overlayForTool } from '../../shared/overlayForTool'
import type { PageRef } from '../../shared/types'
import { clickToFraction, type Size } from './geometry'

const INTERACTIVE = 'input, textarea, select, button, label, a, [role], [tabindex], [contenteditable], [data-overlay-id]'

/** True if the click landed on something on the page (a box, a signature…), not bare paper. */
export function hitSomething(target: Element, sheet: Element): boolean {
  for (let el: Element | null = target; el && el !== sheet; el = el.parentElement) {
    if (el.matches(INTERACTIVE) && el.tagName !== 'CANVAS') return true
  }
  return false
}

/** A tap on bare paper with no tool picked: the page and the spot, as page fractions. */
export interface BlankTap {
  pageId: string
  x: number
  y: number
}

/**
 * Click handler for one page's sheet (the turned box holding canvas + layers).
 * With no tool, a tap on bare paper reports its spot through `onBlankTap`, except
 * that while a mark is selected the first tap only lets go of it.
 */
export function usePageClick(page: PageRef, size: Size, onBlankTap?: (tap: BlankTap) => void) {
  const { state, dispatch } = useDoc()
  const { tool } = state

  return (e: MouseEvent<HTMLElement>) => {
    const sheet = e.currentTarget
    // A real form box takes the tap itself (a picked tool waits for the next tap on bare paper).
    if (hitSomething(e.target as Element, sheet)) return
    const { x, y } = clickToFraction(e.clientX, e.clientY, sheet.getBoundingClientRect(), page.rotation)
    if (tool.kind === 'select') {
      if (e.defaultPrevented) return
      if (state.selectedOverlayId) dispatch({ type: 'selectOverlay', id: null })
      else onBlankTap?.({ pageId: page.id, x, y })
      return
    }
    const overlay = overlayForTool(tool, page.id, x, y, size.width / size.height)
    if (overlay) dispatch({ type: 'addOverlay', overlay })
    dispatch({ type: 'setTool', tool: { kind: 'select' } })
  }
}
