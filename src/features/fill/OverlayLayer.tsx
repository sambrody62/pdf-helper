import { useEffect } from 'react'
import { useDoc } from '../../shared/DocContext'
import type { PageRef } from '../../shared/types'
import { OverlayItem } from './OverlayItem'
import './fill.css'

interface Props {
  page: PageRef
  size: { width: number; height: number }
}

/**
 * Delete/Backspace is for the page only: nothing focused (right after a tap on
 * the page) or focus on a mark. Never while typing, in a dialog, the sidebar
 * or the toolbar.
 */
function keyIsForPage(target: EventTarget | null): boolean {
  if (document.querySelector('[aria-modal="true"]')) return false
  if (target === document.body) return true
  const el = target as HTMLElement | null
  if (!el || el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable) return false
  return !!el.closest?.('.fill-overlay-layer')
}

/** This page's text boxes, checkmarks and signatures. */
export function OverlayLayer({ page, size }: Props) {
  const { state, dispatch } = useDoc()
  const overlays = (state.doc?.overlays ?? []).filter(o => o.pageId === page.id)
  const selected = overlays.find(o => o.id === state.selectedOverlayId)?.id ?? null

  useEffect(() => {
    if (!selected) return
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === 'Delete' || e.key === 'Backspace') && keyIsForPage(e.target)) {
        e.preventDefault()
        dispatch({ type: 'removeOverlay', id: selected })
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [selected, dispatch])

  if (overlays.length === 0) return null
  return (
    <div className="fill-overlay-layer">
      {overlays.map(o => (
        <OverlayItem key={o.id} overlay={o} page={page} size={size} selected={o.id === selected} />
      ))}
    </div>
  )
}
