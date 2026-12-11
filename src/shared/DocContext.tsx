import { createContext, useContext, useEffect, useReducer, useState, type Dispatch, type ReactNode } from 'react'
import { docReducer, initialState, type DocAction } from './docReducer'
import { loadPdf, type PDFDocumentProxy } from './pdfjs'
import type { DocState } from './types'

interface DocContextValue {
  state: DocState
  dispatch: Dispatch<DocAction>
  /** pdf.js handle for the ORIGINAL bytes; null while loading or closed. */
  pdf: PDFDocumentProxy | null
}

const Ctx = createContext<DocContextValue | null>(null)

export function DocProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(docReducer, initialState)
  // Keep the handle with the bytes it came from, so a newly opened file never
  // sees the previous file's (already destroyed) handle while it loads.
  const [loaded, setLoaded] = useState<{ bytes: Uint8Array; pdf: PDFDocumentProxy } | null>(null)
  const bytes = state.doc?.bytes ?? null
  const pdf = loaded && loaded.bytes === bytes ? loaded.pdf : null

  useEffect(() => {
    if (!bytes) return
    let alive = true
    const task = loadPdf(bytes)
    task.promise.then(p => { if (alive) setLoaded({ bytes, pdf: p }) }, () => { if (alive) setLoaded(null) })
    return () => { alive = false; task.destroy() }
  }, [bytes])

  return <Ctx.Provider value={{ state, dispatch, pdf }}>{children}</Ctx.Provider>
}

export function useDoc(): DocContextValue {
  const v = useContext(Ctx)
  if (!v) throw new Error('useDoc must be used inside <DocProvider>')
  return v
}
