import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useDoc } from '../../shared/DocContext'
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

const PHONE = '(max-width: 620px)'
const hasMedia = () => typeof matchMedia === 'function'

/** On a phone-sized screen the list starts closed, and closes when the window gets that narrow, so the paper gets the width. */
function useOpenUnlessNarrow() {
  const [open, setOpen] = useState(() => !(hasMedia() && matchMedia(PHONE).matches))
  useEffect(() => {
    if (!hasMedia()) return
    const media = matchMedia(PHONE)
    const onChange = (e: { matches: boolean }) => { if (e.matches) setOpen(false) }
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])
  return [open, setOpen] as const
}

/** Side list of page pictures: go to, turn, delete and reorder pages. */
export function PageSidebar() {
  const { state } = useDoc()
  const [open, setOpen] = useOpenUnlessNarrow()
  const { itemProps, dragging, mark } = usePageDrag()
  const pages = state.doc?.pages
  const afterDelete = useFocusAfterDelete(pages?.length ?? 0)
  if (!pages) return null

  return (
    <aside className={open ? 'page-sidebar' : 'page-sidebar is-closed'} aria-label="All pages">
      <button type="button" className="page-toggle" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        {open ? 'Hide pages' : 'Show pages'}
      </button>
      {open && (
        <ol className="page-list" aria-label="Pages" ref={afterDelete.list}>
          {pages.map((page, index) => (
            <PageItem key={page.id} page={page} index={index} count={pages.length}
              className={itemClass(index, dragging, mark)} dragProps={itemProps(index)}
              onDelete={afterDelete.onDelete} />
          ))}
        </ol>
      )}
    </aside>
  )
}
