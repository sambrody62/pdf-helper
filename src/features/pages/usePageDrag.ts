import { useState, type DragEvent } from 'react'
import { useDoc } from '../../shared/DocContext'
import { dropIndex, isLowerHalf } from './dropIndex'

/** Own data type, so a page dropped on a text box doesn't type anything into it. */
const PAGE_TYPE = 'application/x-pdf-helper-page'

export interface DropMark {
  index: number
  after: boolean
}

/** Drag-and-drop reordering for the page list. */
export function usePageDrag() {
  const { state, dispatch } = useDoc()
  const [from, setFrom] = useState<number | null>(null)
  const [mark, setMark] = useState<DropMark | null>(null)

  const end = () => { setFrom(null); setMark(null) }

  const where = (e: DragEvent<HTMLElement>, index: number): DropMark => ({
    index, after: isLowerHalf(e.clientY, e.currentTarget.getBoundingClientRect()),
  })

  function itemProps(index: number) {
    return {
      draggable: true,
      onDragStart: (e: DragEvent<HTMLElement>) => {
        e.dataTransfer?.setData(PAGE_TYPE, String(index))
        if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move'
        setFrom(index)
      },
      onDragOver: (e: DragEvent<HTMLElement>) => {
        if (from === null) return
        e.preventDefault()
        setMark(where(e, index))
      },
      onDrop: (e: DragEvent<HTMLElement>) => {
        if (from === null) return
        e.preventDefault()
        const page = state.doc?.pages[from]
        const { after } = where(e, index)
        if (page) dispatch({ type: 'movePage', pageId: page.id, to: dropIndex(from, index, after) })
        end()
      },
      onDragEnd: end,
    }
  }

  return { itemProps, dragging: from, mark }
}
