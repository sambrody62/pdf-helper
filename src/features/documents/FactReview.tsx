import { useEffect, useRef, useState } from 'react'
import { Button, Icon, IconButton } from '../../shared/pdf-ui'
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
const ON_FILE = /\[[^\]]* on file\]/g
const LABELLED = /^([^:]+):\s*\[[^\]]* on file\]$/
const DOTS = '•••• on file'

/** A fact as she sees it: "SSN: [SSN on file]" shows as the label over dots. */
function FactText({ text }: { text: string }) {
  const labelled = LABELLED.exec(text)
  if (labelled) return <><small>{labelled[1]}</small>{DOTS}</>
  return <>{text.replace(ON_FILE, DOTS)}</>
}

/** "Found N things on …. Remove any that are wrong." Done keeps the rest; she can change any later. */
export function FactReview({ title, found, skippedPages, onSave }: Props) {
  const [rows, setRows] = useState(() => found.filter(f => f.text.trim()).map((f, i) => ({ ...f, key: i })))
  const lead = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    lead.current?.focus()
    lead.current?.scrollIntoView?.({ block: 'nearest' })
  }, [])
  const done = () => onSave(rows.map(r => ({ text: r.text.trim(), ...(r.page === undefined ? {} : { page: r.page }), edited: false })))
  const anyPrivate = rows.some(r => r.text.search(ON_FILE) >= 0)

  return (
    <div className="you-review" role="group" aria-label="Check these facts">
      <p ref={lead} tabIndex={-1}>{rows.length === 0 && found.every(f => !f.text.trim())
        ? "The AI didn't find any facts. You can add them yourself under Your details."
        : `Found ${things(rows.length)} on ${title}. Remove any that are wrong.`}</p>
      {skippedPages > 0 && <p className="ph-fine">We only read the first 8 pages. Add facts from the other pages yourself.</p>}
      {rows.length > 0 && (
        <ul className="ph-rows">
          {rows.map(r => (
            <li key={r.key}>
              <span>{r.page ? <small>Page {r.page}</small> : null}<FactText text={r.text} /></span>
              <IconButton icon="close" tone="quiet" label={`Remove ${r.text}`}
                onClick={() => setRows(rs => rs.filter(x => x.key !== r.key))} />
            </li>
          ))}
        </ul>
      )}
      {anyPrivate && <p className="ph-fine"><Icon name="lock" /> Private numbers are kept only on this device.</p>}
      <Button tone="primary" onClick={done}>Done</Button>
    </div>
  )
}
