import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react'
import type { Pt, Quad } from './homography'
import type { Photo } from './photoGlue'

const NAMES = ['Top left corner', 'Top right corner', 'Bottom right corner', 'Bottom left corner']
/** Arrow keys move a corner this share of the picture. */
const NUDGE = 0.01
const KEYS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }

interface Props {
  photo: Photo
  quad: Quad
  onChange: (quad: Quad) => void
}

/** The photo with the page's outline over it; she drags the four dots (or moves them with the arrow keys) onto the paper's corners. */
export function CornerEditor({ photo, quad, onChange }: Props) {
  const box = useRef<HTMLDivElement>(null)
  // The step starts on the first dot, so she can move it with the arrow keys straight away.
  useEffect(() => { box.current?.querySelector<HTMLElement>('.photo-dot')?.focus() }, [])
  const { width: w, height: h } = photo.img
  const clamp = (p: Pt): Pt => ({ x: Math.min(w, Math.max(0, p.x)), y: Math.min(h, Math.max(0, p.y)) })
  const moved = (i: number, p: Pt) => onChange(quad.map((q, k) => (k === i ? clamp(p) : q)) as Quad)

  const drag = (i: number) => (e: PointerEvent<HTMLButtonElement>) => {
    if (e.type === 'pointerdown') e.currentTarget.setPointerCapture?.(e.pointerId)
    if (e.type === 'pointermove' && !e.currentTarget.hasPointerCapture?.(e.pointerId)) return
    const r = box.current?.getBoundingClientRect()
    if (!r?.width || !r.height) return
    moved(i, { x: ((e.clientX - r.left) / r.width) * w, y: ((e.clientY - r.top) / r.height) * h })
  }
  const nudge = (i: number) => (e: KeyboardEvent<HTMLButtonElement>) => {
    const step = KEYS[e.key]
    if (!step) return
    e.preventDefault()
    moved(i, { x: quad[i].x + step[0] * NUDGE * w, y: quad[i].y + step[1] * NUDGE * h })
  }

  return (
    <div className="photo-corners-pad">
    <div className="photo-corners" ref={box} style={{ aspectRatio: `${w} / ${h}`, width: `min(100%, calc((100vh - 360px) * ${w / h}))` }}>
      <img src={photo.url} alt="Your picture of the paper" />
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
        <polygon points={quad.map(p => `${p.x},${p.y}`).join(' ')} />
      </svg>
      {quad.map((p, i) => (
        <button
          key={NAMES[i]} type="button" className="photo-dot" aria-label={`${NAMES[i]}. Drag it, or use the arrow keys.`}
          style={{ left: `${(p.x / w) * 100}%`, top: `${(p.y / h) * 100}%` }}
          onPointerDown={drag(i)} onPointerMove={drag(i)} onKeyDown={nudge(i)}
        />
      ))}
    </div>
    </div>
  )
}
