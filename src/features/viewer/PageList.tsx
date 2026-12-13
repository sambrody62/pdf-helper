import { useEffect, useRef, type RefObject } from 'react'
import { useDoc } from '../../shared/DocContext'
import { useZoomState } from '../../shared/ZoomContext'
import { useEscapeLayer } from '../../shared/escape/EscapeContext'
import { usePageSizes } from './usePageSizes'
import { fitWidthZoom, zoomIn, zoomOut } from './zoom'
import { ZoomBar } from './ZoomBar'
import { ToolHint } from './ToolHint'
import { PageView, type RenderLayers } from './PageView'
import type { BlankTap } from './usePageClick'
import './viewer.css'

/** Esc puts any active tool away. It is the lowest Escape layer: anything open on top closes first. */
function useEscToSelect() {
  const { state, dispatch } = useDoc()
  useEscapeLayer('tool', state.tool.kind !== 'select', () => dispatch({ type: 'setTool', tool: { kind: 'select' } }))
}

/** Calls the latest `onResize` whenever `ref`'s box changes size (window resize, the device turning). */
function useOnResize(ref: RefObject<HTMLElement | null>, onResize: () => void) {
  const latest = useRef(onResize)
  useEffect(() => { latest.current = onResize })
  useEffect(() => {
    const el = ref.current
    const run = () => latest.current()
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', run)
      return () => window.removeEventListener('resize', run)
    }
    if (!el) return
    const ro = new ResizeObserver(run)
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
}

/** The page size (kept in `ZoomContext`): fitted to the stage (refitted when it resizes), unless picked by hand. */
function useZoom(rootRef: RefObject<HTMLElement | null>, fitNow: () => number | null) {
  const { zoom, setZoom, manualZoom: manual } = useZoomState()
  const fit = () => {
    const z = fitNow()
    if (z !== null) setZoom(z)
  }
  useOnResize(rootRef, () => { if (!manual.current) fit() })
  return {
    zoom,
    fit: () => { manual.current = false; fit() },
    byHand: (step: (z: number) => number) => { manual.current = true; setZoom(step) },
  }
}

interface Props {
  renderLayers: RenderLayers
  /** The one scroll box the pages sit in (the desk); lazy drawing watches against it. */
  scrollRoot: RefObject<HTMLElement | null>
  /** A tap on bare paper with no tool picked (and no mark to let go of). */
  onBlankTap?: (tap: BlankTap) => void
}

/** All pages stacked, with a small zoom pill on top. The desk around it does the scrolling. */
export function PageList({ renderLayers, scrollRoot, onBlankTap }: Props) {
  const { state, pdf } = useDoc()
  const sizes = usePageSizes(pdf)
  const rootRef = useRef<HTMLDivElement>(null)
  const pages = state.doc?.pages ?? []
  useEscToSelect()
  const { zoom, fit, byHand } = useZoom(rootRef, () => sizes
    ? fitWidthZoom(rootRef.current?.clientWidth ?? 0, pages.map(p => sizes[p.source]), pages.map(p => p.rotation))
    : null)

  const fitRef = useRef(fit)
  fitRef.current = fit
  useEffect(() => { if (sizes) fitRef.current() }, [sizes])

  if (!pdf || !sizes) {
    return <div ref={rootRef} className="page-column"><p role="status" className="page-loading">Opening your PDF…</p></div>
  }

  return (
    <div ref={rootRef} className="page-column">
      <div className="page-top">
        <ZoomBar zoom={zoom} onZoomOut={() => byHand(zoomOut)} onZoomIn={() => byHand(zoomIn)} onFit={fit} />
        <ToolHint />
      </div>
      <div className="page-stack">
        {pages.map((page, i) => {
          const base = sizes[page.source]
          return (
            <PageView
              key={page.id}
              page={page}
              number={i + 1}
              size={{ width: base.width * zoom, height: base.height * zoom }}
              pdf={pdf}
              placing={state.tool.kind !== 'select'}
              renderLayers={renderLayers}
              scrollRoot={scrollRoot}
              onBlankTap={onBlankTap}
            />
          )
        })}
      </div>
    </div>
  )
}
