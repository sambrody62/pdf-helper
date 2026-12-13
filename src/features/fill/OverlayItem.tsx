import { useRef, type PointerEvent, type ReactNode } from 'react'
import { useDoc } from '../../shared/DocContext'
import { Icon } from '../../shared/pdf-ui'
import type { Box, Overlay, PageRef } from '../../shared/types'
import { moveBox, resizeBox } from './geometry'
import { useDrag } from './useDrag'
import { TextBox } from './TextBox'

interface Props {
  overlay: Overlay
  page: PageRef
  size: { width: number; height: number }
  selected: boolean
}

const NAMES = { text: 'Text box', check: 'Checkmark', signature: 'Signature' } as const

function Content({ overlay, size, selected }: Pick<Props, 'overlay' | 'size' | 'selected'>): ReactNode {
  switch (overlay.kind) {
    case 'check':
      return (
        <svg role="img" aria-label="Checkmark" viewBox="0 0 24 24" className="fill-check">
          <path d="M3 13 L9 19 L21 5" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )
    case 'signature':
      return <img src={overlay.dataUrl} alt="Signature" draggable={false} className="fill-signature" />
    case 'text':
      return <TextBox overlay={overlay} size={size} selected={selected} />
  }
}

/** A mark ending past this share of the page width puts its buttons on its left, so they stay on screen. */
const EDGE = 0.85

const stop = (e: { stopPropagation: () => void }) => e.stopPropagation()
/** Pressing a handle must not pull focus out of the typing area. */
const keepFocus = (e: { preventDefault: () => void }) => e.preventDefault()

/** One text box, checkmark or signature: drag to move, corner to resize, × to delete. */
export function OverlayItem({ overlay, page, size, selected }: Props) {
  const { dispatch } = useDoc()
  const startBox = useRef<Box>(overlay.box)
  const remember = () => { startBox.current = overlay.box }
  const select = () => { if (!selected) dispatch({ type: 'selectOverlay', id: overlay.id }) }
  const setBox = (box: Box) => dispatch({ type: 'updateOverlay', id: overlay.id, patch: { box } })
  const drag = { rotation: page.rotation, size }
  const move = useDrag({ ...drag, onStart: () => { remember(); select() }, onMove: (dx, dy) => setBox(moveBox(startBox.current, dx, dy)) })
  const resize = useDrag({ ...drag, onStart: remember, onMove: (dx, dy) => setBox(resizeBox(startBox.current, dx, dy, overlay.kind !== 'text')) })

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    // Pressing inside the typing area edits text instead of dragging.
    if ((e.target as HTMLElement).closest('textarea, button')) { stop(e); select(); return }
    move.onPointerDown(e)
  }
  const { x, y, w, h } = overlay.box
  return (
    <div
      role="group"
      aria-label={NAMES[overlay.kind]}
      className={`fill-item fill-item-${overlay.kind}${selected ? ' is-selected' : ''}${x + w > EDGE ? ' is-edge' : ''}`}
      style={{ left: `${x * size.width}px`, top: `${y * size.height}px`, width: `${w * size.width}px`, height: `${h * size.height}px` }}
      tabIndex={overlay.kind === 'text' ? undefined : 0}
      {...move}
      onPointerDown={onPointerDown}
      onFocus={select}
      onClick={stop}
    >
      <Content overlay={overlay} size={size} selected={selected} />
      {selected && (
        <>
          {overlay.kind === 'text' && (
            <button type="button" className="fill-grip" aria-label="Move" onMouseDown={keepFocus} {...move}><Icon name="grid" /></button>
          )}
          <button type="button" className="fill-delete" aria-label="Delete this" onPointerDown={stop}
            onClick={() => dispatch({ type: 'removeOverlay', id: overlay.id })}><Icon name="close" /></button>
          <button type="button" className="fill-resize" aria-label="Make bigger or smaller" onMouseDown={keepFocus} {...resize} />
        </>
      )}
    </div>
  )
}
