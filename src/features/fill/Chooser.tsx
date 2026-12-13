import { useLayoutEffect, useRef, useState } from 'react'
import { useDoc } from '../../shared/DocContext'
import { useEscapeLayer } from '../../shared/escape/EscapeContext'
import { isBlankName } from '../../shared/blankLines'
import { overlayForTool } from '../../shared/overlayForTool'
import { Button, type IconName } from '../../shared/pdf-ui'
import { useFormFields } from '../../shared/useFormFields'
import type { PageRef, Rotation } from '../../shared/types'
import './fill.css'

/** Where she tapped bare paper: the page and the spot, as page fractions. */
export interface Spot {
  pageId: string
  x: number
  y: number
}

interface Props {
  spot: Spot
  page: PageRef
  size: { width: number; height: number }
  onClose: () => void
}

type Kind = 'text' | 'check' | 'date'

const CHOICES: { kind: Kind; label: string; icon: IconName }[] = [
  { kind: 'text', label: 'Add text', icon: 'type' },
  { kind: 'check', label: 'Checkmark', icon: 'check' },
  { kind: 'date', label: 'Date', icon: 'calendar' },
]

/** Where a page spot shows on screen once the page is turned (fractions of the shown page). */
function shown(x: number, y: number, rotation: Rotation): { u: number; v: number } {
  switch (rotation) {
    case 0: return { u: x, v: y }
    case 90: return { u: 1 - y, v: x }
    case 180: return { u: 1 - x, v: 1 - y }
    case 270: return { u: y, v: 1 - x }
  }
}

/** It opens right and below the spot, and flips left near the right edge and up near the bottom. */
function flipsAt(spot: Spot, rotation: Rotation) {
  const { u, v } = shown(spot.x, spot.y, rotation)
  return { left: u > 0.62, up: v > 0.82 }
}

/** Room the dock and the page counter take at the bottom of the screen, in px. */
const DOCK_ROOM = 110

/**
 * Flip it anyway when, opened right and below, it would run off the right of the
 * screen or under the dock (the paper can reach past both).
 */
function useScreenFlip() {
  const ref = useRef<HTMLDivElement>(null)
  const [flip, setFlip] = useState({ left: false, up: false })
  useLayoutEffect(() => {
    const box = ref.current?.getBoundingClientRect()
    if (!box) return
    const left = box.right > window.innerWidth - 8
    const up = box.bottom > window.innerHeight - DOCK_ROOM
    if (left || up) setFlip({ left, up })
  }, [])
  return { ref, flip }
}

/** The page's blank lines, so text added on one takes its size. */
function useLines(page: PageRef) {
  const fields = useFormFields() ?? []
  return fields.filter(f => f.source === page.source && isBlankName(f.name)).map(f => f.box)
}

/** "Add text / Checkmark / Date" at the spot she tapped on bare paper. Escape closes it. */
export function Chooser({ spot, page, size, onClose }: Props) {
  const { dispatch } = useDoc()
  const lines = useLines(page)
  useEscapeLayer('chooser', true, onClose)
  const pick = (kind: Kind) => {
    const overlay = overlayForTool({ kind }, page.id, spot.x, spot.y, size.width / size.height, new Date(), lines)
    if (overlay) dispatch({ type: 'addOverlay', overlay })
    onClose()
  }
  const screen = useScreenFlip()
  // After the flip is measured, and without the browser scrolling the paper to show it.
  useLayoutEffect(() => { screen.ref.current?.querySelector('button')?.focus({ preventScroll: true }) }, [screen.ref])
  const paper = flipsAt(spot, page.rotation)
  const flip = { left: paper.left || screen.flip.left, up: paper.up || screen.flip.up }
  // Turned back by the page's turn, so it always reads upright.
  const turn = page.rotation ? `rotate(${-page.rotation}deg) ` : ''
  const move = `translate(${flip.left ? '-100%' : '0'}, ${flip.up ? 'calc(-100% - 10px)' : '10px'})`
  return (
    <div ref={screen.ref} className="fill-chooser" role="group" aria-label="Add to the paper"
      data-flip={[flip.left && 'left', flip.up && 'up'].filter(Boolean).join(' ')}
      style={{ left: `${spot.x * size.width}px`, top: `${spot.y * size.height}px`, transform: turn + move }}>
      {CHOICES.map(c => (
        <Button key={c.kind} icon={c.icon} tone="quiet" onClick={() => pick(c.kind)}>{c.label}</Button>
      ))}
    </div>
  )
}
