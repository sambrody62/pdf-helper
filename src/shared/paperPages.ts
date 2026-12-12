import { listDocuments, listPages } from './factStore'
import type { SearchPage } from './paperSearch'

/** Every kept page of her saved papers, with the paper's title. Pages of a deleted paper are left out. */
export async function loadPaperPages(): Promise<SearchPage[]> {
  const [docs, kept] = await Promise.all([listDocuments(), listPages()])
  const titles = new Map(docs.map(d => [d.id, d.title]))
  return kept.filter(p => titles.has(p.docId))
    .map(p => ({ docId: p.docId, title: titles.get(p.docId)!, page: p.page, text: p.text }))
}
