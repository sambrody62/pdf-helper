import { useLayoutEffect, useRef, useState, type HTMLAttributes } from 'react'
import { useDoc } from '../../shared/DocContext'
import type { PageRef } from '../../shared/types'
import { PageThumb } from './PageThumb'
import { DeleteConfirm } from './DeleteConfirm'
import { Icon } from '../../shared/pdf-ui'

type Dir = 'up' | 'down'

/** The kit's button look on a plain button, which can hold a ref for focus. */
const KIT = 'ph-button ph-button--default'

interface Props {
  page: PageRef
  index: number
  count: number
  className: string
  dragProps: HTMLAttributes<HTMLLIElement> & { draggable: boolean }
  onDelete: (index: number) => void
  /** Runs after scrolling to the page. */
  onGo?: () => void
}

function goTo(pageId: string) {
  document.getElementById(`page-${pageId}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

/** Keeps focus on the moved page's Up/Down button after it changes place. */
function useMoveFocus(index: number, count: number) {
  const up = useRef<HTMLButtonElement>(null)
  const down = useRef<HTMLButtonElement>(null)
  const pending = useRef<Dir | null>(null)
  useLayoutEffect(() => {
    const dir = pending.current
    if (!dir) return
    pending.current = null
    const atEdge = dir === 'up' ? index === 0 : index === count - 1
    const want = dir === 'up' ? up : down
    const other = dir === 'up' ? down : up
    ;(atEdge ? other : want).current?.focus()
  }, [index, count])
  return { up, down, pending }
}

/** One page tile: picture, number, and its buttons. */
export function PageItem({ page, index, count, className, dragProps, onDelete, onGo }: Props) {
  const { dispatch } = useDoc()
  const [asking, setAsking] = useState(false)
  const focus = useMoveFocus(index, count)
  const del = useRef<HTMLButtonElement>(null)
  const n = index + 1
  const only = count <= 1

  const move = (dir: Dir) => {
    focus.pending.current = dir
    dispatch({ type: 'movePage', pageId: page.id, to: dir === 'up' ? index - 1 : index + 1 })
  }

  return (
    <li className={className} {...dragProps}>
      <button type="button" className="page-go" aria-label={`Go to page ${n}`} onClick={() => { goTo(page.id); onGo?.() }}>
        <PageThumb source={page.source} rotation={page.rotation} />
        <span className="page-number">Page {n}</span>
      </button>
      <div className="page-actions">
        <button type="button" className={KIT} aria-label={`Turn page ${n}`} onClick={() => dispatch({ type: 'rotatePage', pageId: page.id })}>
          <Icon name="rotate" />Turn
        </button>
        <button type="button" className={`${KIT} ph-button--danger`} ref={del} aria-label={`Delete page ${n}`} disabled={only} onClick={() => setAsking(true)}>
          <Icon name="trash" />Delete
        </button>
        <button type="button" className={KIT} ref={focus.up} aria-label={`Move page ${n} up`} disabled={index === 0} onClick={() => move('up')}>
          <Icon name="up" />Up
        </button>
        <button type="button" className={KIT} ref={focus.down} aria-label={`Move page ${n} down`} disabled={index === count - 1} onClick={() => move('down')}>
          <Icon name="down" />Down
        </button>
      </div>
      {only && <p className="page-hint">You can't delete the only page.</p>}
      {asking && !only && (
        <DeleteConfirm number={n} onNo={() => { del.current?.focus(); setAsking(false) }}
          onYes={() => { setAsking(false); onDelete(index); dispatch({ type: 'deletePage', pageId: page.id }) }} />
      )}
    </li>
  )
}
