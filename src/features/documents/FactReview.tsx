import { useEffect, useRef, useState } from 'react'
import { Button, IconButton } from '../../shared/pdf-ui'
import type { Found } from './useReadDocument'

export interface Reviewed { text: string; page?: number; edited: boolean }

interface Props {
  /** The paper's title, as she named it. */
  title: string
  /** What the AI found. Private numbers already read "[SSN on file]" and the like. */
  found: Found[]
  skippedPages: number
  onSave: (facts: Reviewed[]) => void
}

const things = (n: number) => `${n} thing${n === 1 ? '' : 's'}`

/** "Found N things on …. Remove any that are wrong." Done keeps the rest; she can change any later. */
export function FactReview({ title, found, skippedPages, onSave }: Props) {
  const [rows, setRows] = useState(() => found.map((f, i) => ({ ...f, key: i })))
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => { box.current?.focus() }, [])
  const done = () => onSave(rows.map(r => ({ text: r.text, ...(r.page === undefined ? {} : { page: r.page }), edited: false })))

  return (
    <div ref={box} tabIndex={-1} className="you-review" role="group" aria-label="Check these facts">
      <p>{found.length === 0 ? "The AI didn't find any facts. You can add them yourself under Your details."
        : `Found ${things(rows.length)} on ${title}. Remove any that are wrong.`}</p>
      {skippedPages > 0 && <p className="ph-fine">We only read the first 8 pages. Add facts from the other pages yourself.</p>}
      {rows.length > 0 && (
        <ul className="ph-rows">
          {rows.map(r => (
            <li key={r.key}>
              <span>{r.page ? <small>Page {r.page}</small> : null}{r.text}</span>
              <IconButton icon="close" tone="quiet" label={`Remove ${r.text}`}
                onClick={() => setRows(rs => rs.filter(x => x.key !== r.key))} />
            </li>
          ))}
        </ul>
      )}
      <Button tone="primary" onClick={done}>Done</Button>
    </div>
  )
}
