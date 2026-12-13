import { useEffect, useRef, useSyncExternalStore } from 'react'
import { appUpdate } from '../shared/appUpdate'
import { useNotice } from '../shared/notice/NoticeContext'

/** Tells the update gate whether a PDF is open, so a new version reloads only when none is. */
export function useUpdateWhenClosed(hasDoc: boolean): void {
  useEffect(() => { appUpdate.setDocOpen(hasDoc) }, [hasDoc])
}

/**
 * While a new version waits, says so with "Update now". That closes the PDF the
 * usual way (`askClose` asks first if there are unsaved changes); the closed PDF
 * lets the gate reload.
 */
export function useUpdateNotice(askClose: () => void): void {
  const waiting = useSyncExternalStore(appUpdate.subscribe, appUpdate.isWaiting)
  const { say } = useNotice()
  // askClose is new each render; the message should be said once, not on every render.
  const close = useRef(askClose)
  close.current = askClose
  useEffect(() => {
    if (waiting) say({ text: 'A new version of PDF Helper is ready.', tone: 'info', action: { label: 'Update now', run: () => close.current() } })
  }, [waiting, say])
}
