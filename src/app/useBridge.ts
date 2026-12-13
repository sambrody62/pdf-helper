import { useCallback, useEffect, useRef, useState } from 'react'

/** The temporary bridges to the old windows, until each moves into its own panel. */
export type BridgeId = 'fill' | 'detailsFill' | 'myDetails' | 'documents' | 'email' | 'sign'

export interface Bridge {
  open: BridgeId | null
  show: (id: BridgeId, opener: HTMLElement | null) => void
  close: () => void
}

/**
 * Which old window is open. Closing puts focus back on what opened it, or on
 * `fallback()` ("More") when that is gone, as a menu item is.
 */
export function useBridge(fallback: () => HTMLElement | null): Bridge {
  const [open, setOpen] = useState<BridgeId | null>(null)
  const opener = useRef<HTMLElement | null>(null)
  const closing = useRef(false)
  const latestFallback = useRef(fallback)
  useEffect(() => { latestFallback.current = fallback })

  const show = useCallback((id: BridgeId, from: HTMLElement | null) => {
    opener.current = from
    setOpen(id)
  }, [])
  const close = useCallback(() => {
    closing.current = true
    setOpen(null)
  }, [])

  // A passive effect, so it runs after the window's own clean-up has tried its opener.
  useEffect(() => {
    if (open !== null || !closing.current) return
    closing.current = false
    const back = opener.current?.isConnected ? opener.current : latestFallback.current()
    back?.focus()
  }, [open])

  return { open, show, close }
}
