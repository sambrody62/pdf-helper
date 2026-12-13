import { useId, useMemo, useState, type ReactNode } from 'react'
import { IconButton } from '../../shared/pdf-ui'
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
  return <span>{parts}</span>
}

/** What the live line says: read first, no matches (shown), or a count (for screen readers only). */
function status(query: string, pages: SearchPage[], found: number): { text: string; shown: boolean } {
  if (!query.trim()) return { text: '', shown: false }
  if (pages.length === 0) return { text: 'Read a paper first. Then you can search it.', shown: true }
  if (found === 0) return { text: 'No matches in your papers.', shown: true }
  return { text: found === 1 ? '1 match' : `${found} matches`, shown: false }
}

/** "Search your papers" at the top of You: finds words in her saved papers on this computer. Nothing is sent anywhere. */
export function PaperSearch({ pages }: { pages: SearchPage[] }) {
  const [query, setQuery] = useState('')
  const results = useMemo(() => searchPapers(query, pages), [query, pages])
  const id = useId()
  const line = status(query, pages, results.length)

  return (
    <div className="you-search" role="search">
      <label htmlFor={id} className="ph-sr">Search your papers</label>
      <span className="you-search-box">
        <input id={id} className="ph-input" type="search" value={query} onChange={e => setQuery(e.target.value)}
          placeholder="Search your papers, like “case number”" autoComplete="off" />
        {query && <IconButton icon="close" tone="quiet" label="Clear search" onClick={() => setQuery('')} />}
      </span>
      <p aria-live="polite" className={line.shown ? 'ph-quiet-line' : 'ph-sr'}>{line.text}</p>
      {results.length > 0 && (
        <ol className="you-hits" aria-label="Search results">
          {results.map(r => (
            <li key={`${r.docId}-${r.page}-${r.text.slice(0, 20)}`}>
              <small>{r.title} · page {r.page}</small>
              <Marked passage={r} />
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
