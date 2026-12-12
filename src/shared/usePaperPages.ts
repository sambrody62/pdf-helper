import { useEffect, useState } from 'react'
import { subscribe } from './factStore'
import { loadPaperPages } from './paperPages'
import type { SearchPage } from './paperSearch'

/** Every kept page of her saved papers, with the paper's title, for searching. Null while loading. */
export function usePaperPages(): SearchPage[] | null {
  const [pages, setPages] = useState<SearchPage[] | null>(null)

  useEffect(() => {
    let live = true
    const reload = async () => {
      try {
        const out = await loadPaperPages()
        if (live) setPages(out)
      } catch {
        // The papers can't be opened; useFactStore shows the message. Search just finds nothing.
        if (live) setPages([])
      }
    }
    void reload()
    const stop = subscribe(() => { void reload() })
    return () => { live = false; stop() }
  }, [])

  return pages
}
