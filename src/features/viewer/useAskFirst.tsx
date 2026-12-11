import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useDoc } from '../../shared/DocContext'
import { requestSave } from '../../shared/saveRequest'
import { UnsavedQuestion, type Leaving } from './UnsavedQuestion'

/**
 * `ask(go)` runs `go` at once when nothing changed since the last save;
 * otherwise it shows the "your changes will be lost" question first.
 */
export function useAskFirst(leaving: Leaving): { ask: (go: () => void) => void; question: ReactNode } {
  const { state } = useDoc()
  const [pending, setPending] = useState<{ go: () => void } | null>(null)
  const dirty = useRef(state.dirty)
  dirty.current = state.dirty

  const ask = (go: () => void) => {
    if (dirty.current) setPending({ go })
    else go()
  }

  const name = state.doc?.name
  const question = pending && name ? (
    <UnsavedQuestion
      leaving={leaving}
      name={name}
      onSave={() => { setPending(null); requestSave() }}
      onGo={() => { setPending(null); pending.go() }}
      onKeep={() => setPending(null)}
    />
  ) : null
  return { ask, question }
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
