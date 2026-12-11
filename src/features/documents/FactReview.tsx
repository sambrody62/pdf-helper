import { useEffect, useRef, useState } from 'react'
import type { Found } from './useReadDocument'

export interface Reviewed { text: string; page?: number; edited: boolean }

interface Props {
  found: Found[]
  skippedPages: number
  onSave: (facts: Reviewed[]) => void
  onCancel: () => void
}

interface Row extends Found { keep: boolean; original: string }

const plural = (n: number) => `${n} fact${n === 1 ? '' : 's'}`

/** The facts the AI found: tick the ones to keep, fix any words, then save. */
export function FactReview({ found, skippedPages, onSave, onCancel }: Props) {
  const [rows, setRows] = useState<Row[]>(() => found.map(f => ({ ...f, keep: true, original: f.text })))
  const set = (i: number, part: Partial<Row>) => setRows(rs => rs.map((r, j) => (j === i ? { ...r, ...part } : r)))
  const kept = rows.filter(r => r.keep && r.text.trim())
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => { box.current?.focus() }, [])

  const save = () => onSave(kept.map(r => ({
    text: r.text.trim(), ...(r.page === undefined ? {} : { page: r.page }), edited: r.text.trim() !== r.original,
  })))

  return (
    <div ref={box} tabIndex={-1} className="doc-review" role="group" aria-label="Check these facts">
      <p><strong>Check these facts.</strong> Untick any that are wrong. You can fix the words.</p>
      {skippedPages > 0 && <p className="dlg-note">We only read the first 8 pages. Add facts from the other pages yourself.</p>}
      {rows.length === 0 && <p>The AI didn't find any facts. You can add them yourself below.</p>}
      <ol className="doc-facts">
        {rows.map((r, i) => (
          <li key={i} className="doc-review-row">
            <label className="doc-keep">
              <input type="checkbox" aria-label={`Keep fact ${i + 1}`} checked={r.keep}
                onChange={e => set(i, { keep: e.target.checked })} />
            </label>
            <input type="text" aria-label={`Fact ${i + 1}`} value={r.text} disabled={!r.keep}
              onChange={e => set(i, { text: e.target.value })} />
          </li>
        ))}
      </ol>
      <div className="dlg-actions">
        <button type="button" onClick={onCancel}>Cancel</button>
        {rows.length > 0 && (
          <button type="button" className="primary" disabled={kept.length === 0} onClick={save}>
            Save {plural(kept.length)}
          </button>
        )}
      </div>
    </div>
  )
}
