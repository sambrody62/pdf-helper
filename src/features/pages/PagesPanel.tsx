import { useLayoutEffect, useRef, useState } from 'react'
import { useDoc } from '../../shared/DocContext'
import { PageTile } from '../../shared/pdf-ui'
import { PageThumb } from './PageThumb'
import { PageActions } from './PageActions'
import { usePageDrag } from './usePageDrag'
import './pages.css'

function itemClass(index: number, dragging: number | null, mark: { index: number; after: boolean } | null) {
  const c = ['page-item']
  if (dragging === index) c.push('is-dragging')
  if (mark?.index === index && dragging !== index) c.push(mark.after ? 'drop-after' : 'drop-before')
  return c.join(' ')
}

function goTo(pageId: string) {
  document.getElementById(`page-${pageId}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

/** After a delete, moves focus to the picked tile (the page that took the deleted one's place). */
function useFocusAfterDelete(count: number) {
  const list = useRef<HTMLOListElement>(null)
  const pending = useRef(false)
  useLayoutEffect(() => {
    if (!pending.current) return
    pending.current = false
    list.current?.querySelector<HTMLButtonElement>('[aria-current="page"]')?.focus()
  }, [count])
  return { list, pending }
}

/**
 * The Pages panel's body: page tiles in rows of three, and one row of buttons
 * for the picked page. Tapping a tile picks it and scrolls the paper to it.
 */
export function PagesPanel() {
  const { state } = useDoc()
  const { itemProps, dragging, mark } = usePageDrag()
  const [picked, setPicked] = useState<string | null>(null)
  const pages = state.doc?.pages
  const afterDelete = useFocusAfterDelete(pages?.length ?? 0)
  // Page 1 is picked until she picks another, and stays picked as it moves.
  if (pages?.length && !pages.some(p => p.id === picked)) setPicked(pages[0].id)
  if (!pages) return null
  const index = Math.max(0, pages.findIndex(p => p.id === picked))
  const page = pages[index]

  const onDelete = (at: number) => {
    afterDelete.pending.current = true
    const next = pages[at + 1] ?? pages[at - 1]
    if (next) setPicked(next.id)
  }

  return (
    <>
      <ol className="page-grid" aria-label="Pages" ref={afterDelete.list}>
        {pages.map((p, i) => (
          <li key={p.id} className={itemClass(i, dragging, mark)} {...itemProps(i)}>
            <PageTile number={i + 1} selected={i === index} onClick={() => { setPicked(p.id); goTo(p.id) }}>
              <PageThumb source={p.source} rotation={p.rotation} />
            </PageTile>
          </li>
        ))}
      </ol>
      {page && <PageActions key={page.id} page={page} index={index} count={pages.length} onDelete={onDelete} />}
    </>
  )
}
