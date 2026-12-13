import { useRef, type ReactNode, type RefObject } from 'react'
import type { PDFDocumentProxy } from '../../shared/pdfjs'
import type { PageRef } from '../../shared/types'
import { outerSize, type Size } from './geometry'
import { useNearViewport } from '../../shared/useNearViewport'
import { useCanvasRender } from '../../shared/useCanvasRender'
import { usePageClick, type BlankTap } from './usePageClick'
import { usePageDrop } from './usePageDrop'

export type RenderLayers = (page: PageRef, size: Size) => ReactNode

interface Props {
  page: PageRef
  number: number
  /** Unrotated page size in CSS px at the current zoom. */
  size: Size
  pdf: PDFDocumentProxy
  placing: boolean
  renderLayers: RenderLayers
  /** The scrolling box the pages sit in. */
  scrollRoot: RefObject<HTMLElement | null>
  onBlankTap?: (tap: BlankTap) => void
}

/** One page: outer box sized for the turn, inner sheet turned with CSS. */
export function PageView({ page, number, size, pdf, placing, renderLayers, scrollRoot, onBlankTap }: Props) {
  const outerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const near = useNearViewport(outerRef, scrollRoot)
  const failed = useCanvasRender(canvasRef, pdf, page.source, size.width, near)
  const onClick = usePageClick(page, size, onBlankTap)
  const drop = usePageDrop(page, size)
  const outer = outerSize(size, page.rotation)

  return (
    <div
      ref={outerRef}
      id={`page-${page.id}`}
      role="group"
      aria-label={`Page ${number}`}
      className={`page-outer${placing ? ' is-placing' : ''}`}
      style={{ width: `${outer.width}px`, height: `${outer.height}px` }}
    >
      <div
        className="page-sheet"
        onClick={onClick}
        {...drop}
        style={{
          width: `${size.width}px`,
          height: `${size.height}px`,
          left: `${(outer.width - size.width) / 2}px`,
          top: `${(outer.height - size.height) / 2}px`,
          transform: page.rotation ? `rotate(${page.rotation}deg)` : undefined,
        }}
      >
        <canvas ref={canvasRef} className="page-canvas" role="img" aria-label={`Picture of page ${number}`} />
        {failed && <p className="page-failed">Sorry, we couldn’t show this page.</p>}
        <div className="page-layer">{renderLayers(page, size)}</div>
      </div>
    </div>
  )
}
