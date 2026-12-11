import type { MouseEvent } from 'react'
import { useDoc } from '../../shared/DocContext'
import { overlayForTool } from '../../shared/overlayForTool'
import type { PageRef } from '../../shared/types'
import { clickToFraction, type Size } from './geometry'

const INTERACTIVE = 'input, textarea, select, button, a, [role], [tabindex], [contenteditable], [data-overlay-id]'

/** True if the click landed on something on the page (a box, a signature…), not bare paper. */
export function hitSomething(target: Element, sheet: Element): boolean {
  for (let el: Element | null = target; el && el !== sheet; el = el.parentElement) {
    if (el.matches(INTERACTIVE) && el.tagName !== 'CANVAS') return true
  }
  return false
}

/** Click handler for one page's sheet (the turned box holding canvas + layers). */
export function usePageClick(page: PageRef, size: Size) {
  const { state, dispatch } = useDoc()
  const { tool } = state

  return (e: MouseEvent<HTMLElement>) => {
    const sheet = e.currentTarget
    const onSomething = hitSomething(e.target as Element, sheet)
    if (tool.kind === 'select') {
      if (!e.defaultPrevented && !onSomething) dispatch({ type: 'selectOverlay', id: null })
      return
    }
    // A real form box takes the tap itself; keep the tool for the next tap on bare paper.
    if (onSomething) return
    const { x, y } = clickToFraction(e.clientX, e.clientY, sheet.getBoundingClientRect(), page.rotation)
    const overlay = overlayForTool(tool, page.id, x, y, size.width / size.height)
    if (overlay) dispatch({ type: 'addOverlay', overlay })
    dispatch({ type: 'setTool', tool: { kind: 'select' } })
  }
}
