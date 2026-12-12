import { useEffect, useState } from 'react'
import { listDocuments, listPages, subscribe } from './factStore'
import type { SearchPage } from './paperSearch'

/** Every kept page of her saved papers, with the paper's title, for searching. Null while loading. */
export function usePaperPages(): SearchPage[] | null {
  const [pages, setPages] = useState<SearchPage[] | null>(null)

  useEffect(() => {
    let live = true
    const reload = async () => {
      try {
        const [docs, kept] = await Promise.all([listDocuments(), listPages()])
        const titles = new Map(docs.map(d => [d.id, d.title]))
        const out = kept.filter(p => titles.has(p.docId))
          .map(p => ({ docId: p.docId, title: titles.get(p.docId)!, page: p.page, text: p.text }))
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
