import { useLayoutEffect, useRef } from 'react'
import { useDoc } from '../../shared/DocContext'
import { usePanels } from '../../shared/panels/PanelContext'
import { PageItem } from './PageItem'
import { usePageDrag } from './usePageDrag'
import './pages.css'

function itemClass(index: number, dragging: number | null, mark: { index: number; after: boolean } | null) {
  const c = ['page-item']
  if (dragging === index) c.push('is-dragging')
  if (mark?.index === index && dragging !== index) c.push(mark.after ? 'drop-after' : 'drop-before')
  return c.join(' ')
}

/** After a delete, moves focus to the page that took the deleted one's place (or the new last page). */
function useFocusAfterDelete(count: number) {
  const list = useRef<HTMLOListElement>(null)
  const pending = useRef<number | null>(null)
  useLayoutEffect(() => {
    const at = pending.current
    if (at === null) return
    pending.current = null
    const tiles = list.current?.querySelectorAll<HTMLButtonElement>('.page-go')
    if (tiles?.length) tiles[Math.min(at, tiles.length - 1)].focus()
  }, [count])
  return { list, onDelete: (index: number) => { pending.current = index } }
}

/** Below this width the panel covers the paper instead of sitting beside it. */
const COVERS_PAPER = '(max-width: 1099px)'
const coversPaper = () => typeof matchMedia === 'function' && matchMedia(COVERS_PAPER).matches

/** The Pages panel's body: go to, turn, delete and reorder pages. The edge panel around it does the scrolling. */
export function PagesPanel() {
  const { state } = useDoc()
  const { close } = usePanels()
  const { itemProps, dragging, mark } = usePageDrag()
  const pages = state.doc?.pages
  const afterDelete = useFocusAfterDelete(pages?.length ?? 0)
  if (!pages) return null
  // Where the panel covers the paper, it gets out of the way so she sees the page.
  const onGo = () => { if (coversPaper()) close(false) }

  return (
    <ol className="page-list" aria-label="Pages" ref={afterDelete.list}>
      {pages.map((page, index) => (
        <PageItem key={page.id} page={page} index={index} count={pages.length}
          className={itemClass(index, dragging, mark)} dragProps={itemProps(index)}
          onDelete={afterDelete.onDelete} onGo={onGo} />
      ))}
    </ol>
  )
}
