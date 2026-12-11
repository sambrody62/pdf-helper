import { useEffect, useRef, useState, type RefObject } from 'react'
import { renderPage, type PDFDocumentProxy } from './pdfjs'

export interface CanvasRenderOptions {
  /** Highest screen-density multiplier to draw at. */
  maxRatio?: number
  /** Wait until no normal-priority draws are running (for thumbnails). */
  lowPriority?: boolean
}

// Normal-priority draws in progress; low-priority ones wait for these.
const urgent = new Set<Promise<unknown>>()

async function afterUrgentDraws() {
  while (urgent.size > 0) await Promise.allSettled([...urgent])
}

async function draw(
  pdf: PDFDocumentProxy, source: number, canvas: HTMLCanvasElement, width: number,
  signal: AbortSignal, { maxRatio, lowPriority }: CanvasRenderOptions,
) {
  if (lowPriority) {
    await afterUrgentDraws()
    signal.throwIfAborted()
    return renderPage(pdf, source, canvas, width, { signal, maxRatio })
  }
  const p = renderPage(pdf, source, canvas, width, { signal, maxRatio })
  urgent.add(p)
  try { return await p } finally { urgent.delete(p) }
}

/**
 * Draw page `source` into the canvas while `near` is true; free the canvas
 * memory when it scrolls far away. pdf.js can't draw one canvas twice at
 * once, so draws are queued one after another, and a draw that is no longer
 * wanted (new size, scrolled away) is stopped.
 */
export function useCanvasRender(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  pdf: PDFDocumentProxy | null,
  source: number,
  width: number,
  near: boolean,
  { maxRatio, lowPriority }: CanvasRenderOptions = {},
): boolean {
  const queue = useRef<Promise<void>>(Promise.resolve())
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!pdf || !canvas) return
    const stop = new AbortController()
    queue.current = queue.current.then(async () => {
      if (stop.signal.aborted) return
      if (!near) { canvas.width = 0; canvas.height = 0; return }
      try {
        await draw(pdf, source, canvas, width, stop.signal, { maxRatio, lowPriority })
        if (!stop.signal.aborted) setFailed(false)
      } catch (e) {
        if (stop.signal.aborted) return
        // Bad page data, or the file was closed mid-draw.
        console.warn('Page draw failed', e)
        setFailed(true)
      }
    })
    return () => stop.abort()
  }, [canvasRef, pdf, source, width, near, maxRatio, lowPriority])

  return failed
}
