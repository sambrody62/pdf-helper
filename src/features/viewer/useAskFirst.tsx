import { useEffect, useRef } from 'react'
import { useDoc } from '../../shared/DocContext'
import type { Leaving } from '../../shared/panels/types'

/**
 * `ask(kind, go)` runs `go` at once when nothing changed since the last save;
 * otherwise it hands the question to `onAsk(kind, go)`, which shows it and
 * runs `go` only if she says "anyway".
 */
export function useAskFirst(onAsk: (kind: Leaving, go: () => void) => void): (kind: Leaving, go: () => void) => void {
  const { state } = useDoc()
  const dirty = useRef(state.dirty)
  dirty.current = state.dirty
  return (kind, go) => {
    if (dirty.current) onAsk(kind, go)
    else go()
  }
}

/** While there are unsaved changes, Chrome asks before the tab or window closes. */
export function useLeaveGuard(): void {
  const { state } = useDoc()
  useEffect(() => {
    if (!state.dirty) return
    const onLeave = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', onLeave)
    return () => window.removeEventListener('beforeunload', onLeave)
  }, [state.dirty])
}
