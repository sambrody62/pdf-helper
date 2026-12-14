import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export type NoticeTone = 'info' | 'success' | 'warning' | 'error'

export interface Notice {
  text: string
  tone: NoticeTone
  action?: { label: string; run: () => void }
  /** Says what she just did ("Signature added…"): the questions' closing message does not replace it. */
  keep?: boolean
}

export interface Notices {
  notice: Notice | null
  /** Shows `n` in place of any message on screen. */
  say: (n: Notice) => void
  dismiss: () => void
}

const Ctx = createContext<Notices | null>(null)

const FADE_MS = 6000

/**
 * The app's one live message. Only `success` fades on its own (after 6 s), unless it has a button
 * (like Undo): then, like `info`, it stays until the next message; `warning` and `error` stay until she
 * taps the X or the action button.
 */
export function NoticeProvider({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<Notice | null>(null)
  const say = useCallback((n: Notice) => setNotice(n), [])
  const dismiss = useCallback(() => setNotice(null), [])

  useEffect(() => {
    if (notice?.tone !== 'success' || notice.action) return
    const timer = setTimeout(() => setNotice(n => (n === notice ? null : n)), FADE_MS)
    return () => clearTimeout(timer)
  }, [notice])

  const value = useMemo(() => ({ notice, say, dismiss }), [notice, say, dismiss])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

/** The live message. Throws outside `NoticeProvider`, which `App` mounts. */
export function useNotice(): Notices {
  const notices = useContext(Ctx)
  if (!notices) throw new Error('useNotice needs a NoticeProvider')
  return notices
}
