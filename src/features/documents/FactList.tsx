import { useState, type FormEvent } from 'react'
import { changeFact, deleteFact, type Fact } from '../../shared/factStore'
import type { Change } from './types'

interface Props { facts: Fact[]; change: Change }

function FactEditor({ fact, onDone, change }: { fact: Fact; onDone: () => void; change: Change }) {
  const [text, setText] = useState(fact.text)
  const save = async (e: FormEvent) => {
    e.preventDefault()
    const clean = text.trim()
    if (clean && clean !== fact.text && (await change(() => changeFact(fact.id, clean))) === null) return
    onDone()
  }
  return (
    <form className="doc-fact-edit" onSubmit={save}
      onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); onDone() } }}>
      <input type="text" aria-label="Fact" value={text} autoFocus onChange={e => setText(e.target.value)} />
      <button type="submit" className="primary" disabled={!text.trim()}>Save</button>
      <button type="button" onClick={onDone}>Cancel</button>
    </form>
  )
}

/** Saved facts, each with Change and Delete. */
export function FactList({ facts, change }: Props) {
  const [editing, setEditing] = useState<string | null>(null)
  if (facts.length === 0) return <p className="doc-empty">No facts yet.</p>
  return (
    <ul className="doc-facts">
      {facts.map(f => (
        <li key={f.id}>
          {editing === f.id ? <FactEditor fact={f} change={change} onDone={() => setEditing(null)} /> : (
            <div className="doc-fact">
              <span className="doc-fact-text">{f.text}{f.page ? <small> (page {f.page})</small> : null}</span>
              <button type="button" aria-label={`Change: ${f.text}`} onClick={() => setEditing(f.id)}>Change</button>
              <button type="button" aria-label={`Delete: ${f.text}`} onClick={() => void change(() => deleteFact(f.id))}>
                Delete
              </button>
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}
