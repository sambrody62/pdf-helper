import { useEffect, useRef, type RefObject } from 'react'
import { findBox } from '../focusBox'
import { useZoomState } from '../ZoomContext'
import { PHONE } from './place'
import { SETTLE_MS } from './useAnchor'

const lessMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(value, high))

/** How much bigger the paper gets for a box: a small box more, a wide one less, from 1.5× to 2.4×. */
const zoomFor = (box: Element, sheet: Element) =>
  clamp(0.6 / (box.getBoundingClientRect().width / sheet.getBoundingClientRect().width), 1.5, 2.4)

/** Scrolls the desk so the box sits `share` of the way down, centred across (back to the left edge when done). */
function bringIntoView(name: string, desk: HTMLElement, open: boolean) {
  const box = findBox(name)
  if (!box) return
  const b = box.getBoundingClientRect()
  const d = desk.getBoundingClientRect()
  const left = open ? desk.scrollLeft + b.left - d.left - (d.width - b.width) / 2 : 0
  const top = desk.scrollTop + b.top - d.top - d.height * (open ? 0.22 : 0.4)
  desk.scrollTo?.({ left, top, behavior: lessMotion() ? 'auto' : 'smooth' })
}

/**
 * On phones the paper zooms in to the box a question is about (through `ZoomContext`), with the box 22% from
 * the top, then back to the earlier size when the question closes. With less motion it moves at once.
 */
export function useQuestionZoom(name: string | null, desk: RefObject<HTMLElement | null>) {
  const { zoom, setZoom, manualZoom } = useZoomState()
  const now = useRef(zoom)
  const saved = useRef<{ zoom: number; manual: boolean } | null>(null)
  const last = useRef<string | null>(null)
  useEffect(() => { now.current = zoom })
  useEffect(() => {
    const target = name ?? last.current
    last.current = name
    const box = name ? findBox(name) : null
    const sheet = box?.closest('.page-sheet')
    if (name && box && sheet && window.innerWidth <= PHONE) {
      saved.current ??= { zoom: now.current, manual: !!manualZoom.current }
      manualZoom.current = true
      setZoom(saved.current.zoom * zoomFor(box, sheet))
    } else if (!name && saved.current) {
      manualZoom.current = saved.current.manual
      setZoom(saved.current.zoom)
      saved.current = null
    } else return
    const timer = setTimeout(() => { if (target && desk.current) bringIntoView(target, desk.current, !!name) }, lessMotion() ? 0 : SETTLE_MS)
    return () => clearTimeout(timer)
  }, [name, desk, setZoom, manualZoom])
}
