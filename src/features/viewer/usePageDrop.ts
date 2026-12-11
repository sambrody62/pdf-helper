import type { DragEvent } from 'react'
import { useDoc } from '../../shared/DocContext'
import { isDateDrag } from '../../shared/dateTool'
import { overlayForTool } from '../../shared/overlayForTool'
import type { PageRef } from '../../shared/types'
import { clickToFraction, type Size } from './geometry'

/**
 * Drop handlers for one page's sheet: the Date button dropped here puts today's
 * date where it lands, even over a real form box. Any other drag is left alone.
 */
export function usePageDrop(page: PageRef, size: Size) {
  const { state, dispatch } = useDoc()
  return {
    onDragOver: (e: DragEvent<HTMLElement>) => {
      if (!isDateDrag(e.dataTransfer)) return
      e.preventDefault()
      e.dataTransfer.dropEffect = 'copy'
    },
    onDrop: (e: DragEvent<HTMLElement>) => {
      if (!isDateDrag(e.dataTransfer)) return
      e.preventDefault()
      const { x, y } = clickToFraction(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect(), page.rotation)
      const overlay = overlayForTool({ kind: 'date' }, page.id, x, y, size.width / size.height)
      if (overlay) dispatch({ type: 'addOverlay', overlay })
      if (state.tool.kind === 'date') dispatch({ type: 'setTool', tool: { kind: 'select' } })
    },
  }
}
