import { useId, useMemo, useState, type ReactNode } from 'react'
import { searchPapers, type Passage, type SearchPage } from '../../shared/paperSearch'

/** The passage with the searched words wrapped in <mark>. */
function Marked({ passage }: { passage: Passage }) {
  const parts: ReactNode[] = []
  let at = 0
  passage.marks.forEach(([start, end], i) => {
    parts.push(passage.text.slice(at, start), <mark key={i}>{passage.text.slice(start, end)}</mark>)
    at = end
  })
  parts.push(passage.text.slice(at))
  return <p className="doc-passage">{parts}</p>
}

function statusFor(query: string, pages: SearchPage[], found: number): string {
  if (!query.trim()) return ''
  if (pages.length === 0) return 'Read a paper first. Then you can search it.'
  if (found === 0) return 'Nothing found. Try other words.'
  return found === 1 ? 'Found 1 place.' : `Found ${found} places.`
}

/** "Search your papers": finds words in her saved papers on this computer. Nothing is sent anywhere. */
export function PaperSearch({ pages }: { pages: SearchPage[] }) {
  const [query, setQuery] = useState('')
  const results = useMemo(() => searchPapers(query, pages), [query, pages])
  const id = useId()

  return (
    <section className="doc-card doc-search" role="search" aria-labelledby={id}>
      <label id={id} htmlFor={`${id}-box`}>Search your papers</label>
      <input id={`${id}-box`} type="search" value={query} onChange={e => setQuery(e.target.value)}
        placeholder="Like: child support" autoComplete="off" />
      <p aria-live="polite" className="doc-search-status">{statusFor(query, pages, results.length)}</p>
      {results.length > 0 && (
        <ol className="doc-results" aria-label="Search results">
          {results.map(r => (
            <li key={`${r.docId}-${r.page}-${r.text.slice(0, 20)}`}>
              <strong>{r.title}, page {r.page}</strong>
              <Marked passage={r} />
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
