import { useEffect, useRef, useState } from 'react'
import { useDoc } from '../../shared/DocContext'
import { pageAspect } from '../../shared/pdfjs'
import { useCanvasRender } from '../../shared/useCanvasRender'
import { useNearViewport } from '../../shared/useNearViewport'
import type { Rotation } from '../../shared/types'
import './pages.css'

/** Longest side of a thumbnail, in CSS px. */
export const THUMB_SIZE = 110

/** Width to draw a page at so its longest side is `size`, whichever way it is turned. */
export function thumbWidth(aspect: number, size = THUMB_SIZE): number {
  return aspect >= 1 ? size : size * aspect
}

interface Props {
  source: number
  rotation: Rotation
}

/**
 * A small picture of one original page, turned by the user's rotation. Drawn
 * only near the screen, after the big pages, so the Pages panel never slows them.
 */
export function PageThumb({ source, rotation }: Props) {
  const { pdf } = useDoc()
  const frame = useRef<HTMLSpanElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [aspect, setAspect] = useState<number | null>(null)
  const scroller = useRef<Element | null>(null)
  // Runs before useNearViewport's effect: the edge panel is the scroll box.
  useEffect(() => { scroller.current = frame.current?.closest('.ph-edge-panel') ?? null }, [])
  const near = useNearViewport(frame, scroller, '300px 0px')

  useEffect(() => {
    if (!pdf) return
    let alive = true
    pageAspect(pdf, source)
      .then(a => { if (alive) setAspect(a) })
      .catch(() => { /* A page that can't be drawn just shows a blank tile. */ })
    return () => { alive = false }
  }, [pdf, source])

  const width = aspect === null ? 0 : thumbWidth(aspect)
  useCanvasRender(canvas, pdf, source, width, near && aspect !== null, { lowPriority: true })

  return (
    <span ref={frame} className="page-thumb-frame">
      <canvas ref={canvas} className="page-thumb" style={{ transform: `rotate(${rotation}deg)` }} />
    </span>
  )
}
