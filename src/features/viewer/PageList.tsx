import { useEffect, useRef, useState } from 'react'
import { useDoc } from '../../shared/DocContext'
import { useEscapeLayer } from '../../shared/escape/EscapeContext'
import { usePageSizes } from './usePageSizes'
import { fitWidthZoom, zoomIn, zoomOut } from './zoom'
import { ZoomBar } from './ZoomBar'
import { ToolHint } from './ToolHint'
import { PageView, type RenderLayers } from './PageView'
import './viewer.css'

const GUTTER = 16

/** Esc puts any active tool away. It is the lowest Escape layer: anything open on top closes first. */
function useEscToSelect() {
  const { state, dispatch } = useDoc()
  useEscapeLayer('tool', state.tool.kind !== 'select', () => dispatch({ type: 'setTool', tool: { kind: 'select' } }))
}

/** All pages stacked and scrolling, with zoom controls on top. */
export function PageList({ renderLayers }: { renderLayers: RenderLayers }) {
  const { state, pdf } = useDoc()
  const sizes = usePageSizes(pdf)
  const rootRef = useRef<HTMLDivElement>(null)
  const [zoom, setZoom] = useState(1)
  const pages = state.doc?.pages ?? []
  useEscToSelect()

  const fit = () => {
    if (!sizes) return
    const shown = pages.map(p => sizes[p.source])
    setZoom(fitWidthZoom(rootRef.current?.clientWidth ?? 0, shown, pages.map(p => p.rotation), GUTTER))
  }
  const fitRef = useRef(fit)
  fitRef.current = fit
  useEffect(() => { if (sizes) fitRef.current() }, [sizes])

  if (!pdf || !sizes) {
    return <div ref={rootRef} className="page-list"><p role="status" className="page-loading">Opening your PDF…</p></div>
  }

  return (
    <div ref={rootRef} className="page-list">
      <div className="page-top">
        <ZoomBar zoom={zoom} onZoomOut={() => setZoom(zoomOut)} onZoomIn={() => setZoom(zoomIn)} onFit={fit} />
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
              scrollRoot={rootRef}
            />
          )
        })}
      </div>
    </div>
  )
}
