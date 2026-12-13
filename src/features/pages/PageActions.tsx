import { useLayoutEffect, useRef, useState } from 'react'
import { useDoc } from '../../shared/DocContext'
import type { PageRef } from '../../shared/types'
import { DeleteConfirm } from './DeleteConfirm'
import { Icon } from '../../shared/pdf-ui'

type Dir = 'up' | 'down'

/** The kit's button look on a plain button, which can hold a ref for focus. */
const KIT = 'ph-button ph-button--default'
const ICON = `${KIT} ph-icon-button`

interface Props {
  page: PageRef
  index: number
  count: number
  /** Runs just before the page is deleted. */
  onDelete: (index: number) => void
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

/** The one row of buttons for the picked page: Turn, Up, Down, then Delete last. */
export function PageActions({ page, index, count, onDelete }: Props) {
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
  const label = (what: string) => ({ 'aria-label': what, title: what })

  return (
    <>
      <div className="page-actions" role="group" aria-label={`Page ${n} buttons`}>
        <button type="button" className={KIT} aria-label={`Turn page ${n}`} onClick={() => dispatch({ type: 'rotatePage', pageId: page.id })}>
          <Icon name="rotate" />Turn
        </button>
        <button type="button" className={ICON} ref={focus.up} {...label(`Move page ${n} up`)} disabled={index === 0} onClick={() => move('up')}>
          <Icon name="up" />
        </button>
        <button type="button" className={ICON} ref={focus.down} {...label(`Move page ${n} down`)} disabled={index === count - 1} onClick={() => move('down')}>
          <Icon name="down" />
        </button>
        <button type="button" className={`${ICON} ph-button--danger`} ref={del} {...label(`Delete page ${n}`)} disabled={only} onClick={() => setAsking(true)}>
          <Icon name="trash" />
        </button>
      </div>
      {only && <p className="page-hint">You can't delete the only page.</p>}
      {asking && !only && (
        <DeleteConfirm number={n} onNo={() => { del.current?.focus(); setAsking(false) }}
          onYes={() => { setAsking(false); onDelete(index); dispatch({ type: 'deletePage', pageId: page.id }) }} />
      )}
    </>
  )
}
