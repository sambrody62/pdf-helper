import { MAX_ZOOM, MIN_ZOOM } from './zoom'

interface Props {
  zoom: number
  /** It sits over the paper (the desk has scrolled): it fades back until she points at it or tabs to it. */
  recede?: boolean
  onZoomOut: () => void
  onZoomIn: () => void
  onFit: () => void
}

/** −, the size in %, +, and "Fit width" ("Fit" on a phone). */
export function ZoomBar({ zoom, recede, onZoomOut, onZoomIn, onFit }: Props) {
  return (
    <div className="zoom-bar" role="toolbar" aria-label="Page size" data-recede={recede || undefined}>
      <button type="button" aria-label="Zoom out" onClick={onZoomOut} disabled={zoom <= MIN_ZOOM}>−</button>
      <output className="zoom-value" aria-live="polite">{`${Math.round(zoom * 100)}%`}</output>
      <button type="button" aria-label="Zoom in" onClick={onZoomIn} disabled={zoom >= MAX_ZOOM}>+</button>
      <button type="button" onClick={onFit}>Fit{' '}<span className="zoom-fit-more">width</span></button>
    </div>
  )
}
