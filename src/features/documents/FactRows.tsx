import { useState, type FormEvent } from 'react'
import { Button, IconButton } from '../../shared/pdf-ui'
import { changeFact, deleteFact, type Fact } from '../../shared/factStore'
import type { Change } from './types'

interface Props { facts: Fact[]; change: Change }

/** Where a fact came from, in her words: "You told us", or "From Lease, page 2". */
function sourceOf(fact: Fact): string {
  if (fact.docId === null) return fact.source
  return `From ${fact.source}${fact.page ? `, page ${fact.page}` : ''}`
}

function FactEditor({ fact, onDone, change }: { fact: Fact; onDone: () => void; change: Change }) {
  const [text, setText] = useState(fact.text)
  const save = async (e: FormEvent) => {
    e.preventDefault()
    const clean = text.trim()
    if (clean && clean !== fact.text && (await change(() => changeFact(fact.id, clean))) === null) return
    onDone()
  }
  return (
    <form className="ph-mini-form" onSubmit={e => void save(e)}
      onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); onDone() } }}>
      <label><small>{sourceOf(fact)}</small>
        <input className="ph-input" type="text" aria-label="Fact" value={text} autoFocus onChange={e => setText(e.target.value)} />
      </label>
      <div className="ph-panel-actions">
        <Button type="submit" tone="primary" disabled={!text.trim()}>Save</Button>
        <Button tone="quiet" onClick={onDone}>Cancel</Button>
      </div>
    </form>
  )
}

/** Saved facts as rows: where each came from, its words, a pencil to change it and X to remove it. */
export function FactRows({ facts, change }: Props) {
  const [editing, setEditing] = useState<string | null>(null)
  if (facts.length === 0) return null
  return (
    <ul className="ph-rows" aria-label="Facts from your papers and answers">
      {facts.map(f => editing === f.id ? (
        <li key={f.id}><FactEditor fact={f} change={change} onDone={() => setEditing(null)} /></li>
      ) : (
        <li key={f.id}>
          <span><small>{sourceOf(f)}</small>{f.text}</span>
          <IconButton icon="edit" tone="quiet" label={`Change ${f.text}`} onClick={() => setEditing(f.id)} />
          <IconButton icon="close" tone="quiet" label={`Remove ${f.text}`} onClick={() => void change(() => deleteFact(f.id))} />
        </li>
      ))}
    </ul>
  )
}
