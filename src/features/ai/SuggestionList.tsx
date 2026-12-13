import { sourceLine } from '../../shared/fieldStatus'
import type { Suggestion } from './useAiFill'

interface Props {
  rows: Suggestion[]
  onChange: (rows: Suggestion[]) => void
}

const nameOf = (s: Suggestion) => s.field.label || s.field.name

function AnswerInput({ row, onValue }: { row: Suggestion; onValue: (v: string | boolean) => void }) {
  const label = `Answer for ${nameOf(row)}`
  if (row.field.type === 'checkbox') {
    return (
      <select aria-label={label} value={row.value ? 'yes' : 'no'} onChange={e => onValue(e.target.value === 'yes')}>
        <option value="yes">Checked</option>
        <option value="no">Not checked</option>
      </select>
    )
  }
  if (row.field.options?.length) {
    return (
      <select aria-label={label} value={String(row.value)} onChange={e => onValue(e.target.value)}>
        {row.field.options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    )
  }
  return <input type="text" aria-label={label} value={String(row.value)} onChange={e => onValue(e.target.value)} />
}

/** The AI's answers, each with a tick box to keep it and a box to change it. */
export function SuggestionList({ rows, onChange }: Props) {
  const patch = (i: number, p: Partial<Suggestion>) => onChange(rows.map((r, j) => (j === i ? { ...r, ...p } : r)))
  return (
    <ul className="ai-list">
      {rows.map((row, i) => (
        <li key={row.field.name} className="ai-row">
          <label className="ai-use">
            <input
              type="checkbox"
              aria-label={`Use: ${nameOf(row)}`}
              checked={row.use}
              onChange={e => patch(i, { use: e.target.checked })}
            />
            <span>
              {nameOf(row)} <small>(page {row.field.page})</small>
              {row.source && <small> {sourceLine(row.source)}.</small>}
              {row.check && <small className="ai-check"> Please check this one.</small>}
            </span>
          </label>
          <AnswerInput row={row} onValue={value => patch(i, { value, use: true, edited: true })} />
        </li>
      ))}
    </ul>
  )
}
