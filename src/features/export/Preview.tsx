import { useEffect, useRef, useState, type RefObject } from 'react'
import { loadPdf, pageAspect, type PDFDocumentProxy } from '../../shared/pdfjs'
import { useCanvasRender } from '../../shared/useCanvasRender'
import { useNearViewport } from '../../shared/useNearViewport'
import './export.css'

const WIDTH = 480
/** A preview doesn't need full sharpness; this keeps each page small in memory. */
const MAX_RATIO = 1.5
const LETTER = 8.5 / 11

interface PageProps {
  pdf: PDFDocumentProxy
  index: number
  scrollRoot: RefObject<HTMLElement | null>
}

/** One page, drawn only while near what is shown and freed when far away. */
function PreviewPage({ pdf, index, scrollRoot }: PageProps) {
  const box = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [aspect, setAspect] = useState(LETTER)
  const near = useNearViewport(box, scrollRoot)
  useCanvasRender(canvas, pdf, index, WIDTH, near, { maxRatio: MAX_RATIO })

  useEffect(() => {
    let alive = true
    pageAspect(pdf, index).then(a => { if (alive) setAspect(a) }, () => {})
    return () => { alive = false }
  }, [pdf, index])

  return (
    <div ref={box} className="export-page" style={{ aspectRatio: String(aspect) }}>
      <canvas ref={canvas} role="img" aria-label={`Page ${index + 1} of ${pdf.numPages}`} />
    </div>
  )
}

/** The finished document, drawn page by page inside `scrollRoot`. */
export function Preview({ bytes, scrollRoot }: { bytes: Uint8Array; scrollRoot: RefObject<HTMLElement | null> }) {
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let alive = true
    const task = loadPdf(bytes)
    task.promise.then(p => { if (alive) setPdf(p) }, () => { if (alive) setFailed(true) })
    return () => { alive = false; void task.destroy() }
  }, [bytes])
  if (failed) {
    return <p role="alert" className="export-error">We couldn’t show your pages here. You can still save.</p>
  }
  if (!pdf) return <p className="export-status">Drawing your pages…</p>
  return (
    <div className="export-preview">
      {Array.from({ length: pdf.numPages }, (_, i) => <PreviewPage key={i} pdf={pdf} index={i} scrollRoot={scrollRoot} />)}
    </div>
  )
}
