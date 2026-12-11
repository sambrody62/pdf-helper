import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { smoothStroke, type Point } from './smooth'

const LINE = 3
const INK = '#0f172a'

/** Match the canvas pixels to its on-screen size (sharp on high-density screens). */
function fitCanvas(canvas: HTMLCanvasElement) {
  const rect = canvas.getBoundingClientRect()
  const ratio = window.devicePixelRatio || 1
  canvas.width = Math.round(rect.width * ratio)
  canvas.height = Math.round(rect.height * ratio)
}

function paint(canvas: HTMLCanvasElement, strokes: Point[][]) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const ratio = window.devicePixelRatio || 1
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  Object.assign(ctx, { lineWidth: LINE, lineCap: 'round', lineJoin: 'round', strokeStyle: INK })
  for (const points of strokes) {
    const { start, curves } = smoothStroke(points)
    if (!start) continue
    ctx.beginPath()
    ctx.moveTo(start.x, start.y)
    for (const c of curves) ctx.quadraticCurveTo(c.cx, c.cy, c.x, c.y)
    ctx.stroke()
  }
}

const at = (e: PointerEvent<HTMLCanvasElement>): Point => {
  const r = e.currentTarget.getBoundingClientRect()
  return { x: e.clientX - r.left, y: e.clientY - r.top }
}

/** Pen strokes on a canvas: pointer handlers (finger, stylus, mouse), plus clear. */
export function usePad() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const strokes = useRef<Point[][]>([])
  /** The one pointer drawing right now; other fingers or a palm are ignored. */
  const drawing = useRef<number | null>(null)
  const [hasInk, setHasInk] = useState(false)

  useEffect(() => {
    const c = canvas.current
    if (!c) return
    const refit = () => { fitCanvas(c); paint(c, strokes.current) }
    refit()
    window.addEventListener('resize', refit)
    return () => window.removeEventListener('resize', refit)
  }, [])

  const handlers = {
    onPointerDown: (e: PointerEvent<HTMLCanvasElement>) => {
      if (drawing.current !== null) return
      e.currentTarget.setPointerCapture?.(e.pointerId)
      drawing.current = e.pointerId
      strokes.current.push([at(e)])
      paint(e.currentTarget, strokes.current)
      setHasInk(true)
    },
    onPointerMove: (e: PointerEvent<HTMLCanvasElement>) => {
      if (drawing.current !== e.pointerId) return
      strokes.current[strokes.current.length - 1].push(at(e))
      paint(e.currentTarget, strokes.current)
    },
    onPointerUp: (e: PointerEvent<HTMLCanvasElement>) => { if (drawing.current === e.pointerId) drawing.current = null },
    onPointerCancel: (e: PointerEvent<HTMLCanvasElement>) => { if (drawing.current === e.pointerId) drawing.current = null },
  }

  const clear = () => {
    strokes.current = []
    if (canvas.current) paint(canvas.current, [])
    setHasInk(false)
  }

  return { canvas, handlers, hasInk, clear }
}
