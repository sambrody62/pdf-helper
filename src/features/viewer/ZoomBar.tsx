import { MAX_ZOOM, MIN_ZOOM } from './zoom'

interface Props {
  zoom: number
  onZoomOut: () => void
  onZoomIn: () => void
  onFit: () => void
}

/** −, the size in %, +, and "Fit width" ("Fit" on a phone). */
export function ZoomBar({ zoom, onZoomOut, onZoomIn, onFit }: Props) {
  return (
    <div className="zoom-bar" role="toolbar" aria-label="Page size">
      <button type="button" aria-label="Zoom out" onClick={onZoomOut} disabled={zoom <= MIN_ZOOM}>−</button>
      <output className="zoom-value" aria-live="polite">{`${Math.round(zoom * 100)}%`}</output>
      <button type="button" aria-label="Zoom in" onClick={onZoomIn} disabled={zoom >= MAX_ZOOM}>+</button>
      <button type="button" onClick={onFit}>Fit{' '}<span className="zoom-fit-more">width</span></button>
    </div>
  )
}
