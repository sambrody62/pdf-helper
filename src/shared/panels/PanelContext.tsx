import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useEscapeLayer } from '../escape/EscapeContext'
import type { PanelRequest } from './types'

export interface Panels {
  panel: PanelRequest | null
  /** Opens `p` in place of any open panel. `opener` (default: what has focus) gets focus back on close. */
  show: (p: PanelRequest, opener?: HTMLElement | null) => void
  /** `returnFocus` is false when the next step takes focus itself. */
  close: (returnFocus?: boolean) => void
  toggle: (p: PanelRequest, opener?: HTMLElement | null) => void
  /** Opens `p` only when no panel is open right now (an offer, not something she asked for); true when it did. */
  showIfNone: (p: PanelRequest) => boolean
}

const Ctx = createContext<Panels | null>(null)

const firstDockButton = () => document.querySelector<HTMLElement>('.ph-dock button')
/** Gone, the page itself, or hidden (the file chooser) cannot take focus back. */
const canTakeFocus = (el: HTMLElement | null): el is HTMLElement =>
  !!el && el.isConnected && el !== document.body && !el.closest('[hidden]')

/**
 * One panel at a time. Closing returns focus to whatever opened the first panel
 * in a chain, or to the first dock button when that is gone or hidden. Escape (the
 * `panel` layer) closes it.
 */
export function PanelProvider({ children }: { children: ReactNode }) {
  const [panel, setPanel] = useState<PanelRequest | null>(null)
  const origin = useRef<HTMLElement | null>(null)
  const refocus = useRef(false)
  // The open panel's id at call time, for `show` and `toggle` between renders.
  const openId = useRef<string | null>(null)
  openId.current = panel?.id ?? null

  const show = useCallback((p: PanelRequest, opener?: HTMLElement | null) => {
    if (openId.current === null) origin.current = opener ?? (document.activeElement as HTMLElement | null)
    openId.current = p.id
    setPanel(p)
  }, [])
  const close = useCallback((returnFocus = true) => {
    refocus.current = returnFocus
    openId.current = null
    setPanel(null)
  }, [])
  const toggle = useCallback((p: PanelRequest, opener?: HTMLElement | null) => {
    if (openId.current === p.id) close()
    else show(p, opener)
  }, [show, close])

  const showIfNone = useCallback((p: PanelRequest) => {
    if (openId.current !== null) return false
    show(p)
    return true
  }, [show])

  useEscapeLayer('panel', panel !== null, () => close())

  // A passive effect, so it runs after the panel has gone from the page.
  useEffect(() => {
    if (panel !== null || !refocus.current) return
    refocus.current = false
    const back = canTakeFocus(origin.current) ? origin.current : firstDockButton()
    back?.focus()
  }, [panel])

  const value = useMemo(() => ({ panel, show, close, toggle, showIfNone }), [panel, show, close, toggle, showIfNone])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

/** The one edge panel's state. Throws outside `PanelProvider`, which `App` mounts. */
export function usePanels(): Panels {
  const panels = useContext(Ctx)
  if (!panels) throw new Error('usePanels needs a PanelProvider')
  return panels
}
