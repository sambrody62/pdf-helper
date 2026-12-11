import { useLayoutEffect, useRef, type MouseEvent } from 'react'
import { useDoc } from '../../shared/DocContext'
import type { Box, TextOverlay } from '../../shared/types'
import { fitText, LINE_HEIGHT } from './geometry'

interface Props {
  overlay: TextOverlay
  size: { width: number; height: number }
  selected: boolean
}

const MIN_FONT = 0.008
const MAX_FONT = 0.08
const STEP = 1.2

/** Make the box at least as big as `need`, staying on the page. */
function grow(box: Box, need: { w: number; h: number }): Box {
  return { ...box, w: Math.min(Math.max(box.w, need.w), 1 - box.x), h: Math.min(Math.max(box.h, need.h), 1 - box.y) }
}

const keepFocus = (e: MouseEvent) => e.preventDefault()

/** Words typed onto the page, edited in place, with A− / A+ for size. */
export function TextBox({ overlay, size, selected }: Props) {
  const { dispatch } = useDoc()
  const aspect = size.width / size.height
  const patch = (p: Partial<TextOverlay>) => dispatch({ type: 'updateOverlay', id: overlay.id, patch: p })

  const type = (text: string) => patch({ text, box: grow(overlay.box, fitText(text, overlay.fontSize, aspect)) })
  const resize = (factor: number) => {
    const fontSize = Math.min(MAX_FONT, Math.max(MIN_FONT, overlay.fontSize * factor))
    const need = fitText(overlay.text, fontSize, aspect)
    const scaled = { ...overlay.box, w: overlay.box.w * (fontSize / overlay.fontSize), h: 0 }
    patch({ fontSize, box: grow(scaled, need) })
  }
  // The width guess can be short (capital letters); grow to the real width.
  const area = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => {
    const need = (area.current?.scrollWidth ?? 0) / size.width
    const box = grow(overlay.box, { w: need, h: 0 })
    if (box.w > overlay.box.w + 1e-6) dispatch({ type: 'updateOverlay', id: overlay.id, patch: { box } })
  })
  const leave = () => {
    if (!overlay.text.trim()) dispatch({ type: 'removeOverlay', id: overlay.id })
  }

  return (
    <>
      <textarea
        ref={area}
        className="fill-text"
        aria-label="Your text"
        value={overlay.text}
        wrap="off"
        rows={1}
        autoFocus={selected && overlay.text === ''}
        style={{ fontSize: `${overlay.fontSize * size.height}px`, lineHeight: LINE_HEIGHT }}
        onChange={e => type(e.target.value)}
        onBlur={leave}
      />
      {selected && (
        <span className="fill-text-size">
          <button type="button" aria-label="Smaller letters" onMouseDown={keepFocus} onClick={() => resize(1 / STEP)}>A−</button>
          <button type="button" aria-label="Bigger letters" onMouseDown={keepFocus} onClick={() => resize(STEP)}>A+</button>
        </span>
      )}
    </>
  )
}
