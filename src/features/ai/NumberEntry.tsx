import { useState, type FormEvent } from 'react'
import { Button } from '../../shared/pdf-ui'
import type { MyDetails } from '../../shared/myDetails'
import { einText } from '../../shared/privateDigits'
import { US_STATES } from '../../shared/usStates'
import { SecretInput } from './SecretInput'

export type NumberKind = 'ssn' | 'ein' | 'licenseNumber'

const HINT: Record<NumberKind, string | undefined> = {
  ssn: '9 numbers', ein: '9 numbers, from the tax office’s letter', licenseNumber: undefined,
}

/** What gets saved: an SSN as 123-45-6789, an EIN as 12-3456789, a license in capitals. Null until it is ready. */
function cleaned(kind: NumberKind, raw: string): string | null {
  if (kind === 'licenseNumber') {
    const s = raw.trim().toUpperCase()
    return s.length >= 4 ? s : null
  }
  const d = raw.replace(/\D/g, '')
  if (d.length !== 9) return null
  return kind === 'ein' ? einText(d) : `${d.slice(0, 3)}-${d.slice(3, 5)}-${d.slice(5)}`
}

interface Props {
  kind: NumberKind
  label: string
  /** The license state saved now, to start the picker on. */
  state: string
  onSave: (part: Partial<MyDetails>) => void
  onCancel: () => void
}

/** Type one private number (and the license's state). Save stays off until it looks right. */
export function NumberEntry({ kind, label, state: savedState, onSave, onCancel }: Props) {
  const [value, setValue] = useState('')
  const [state, setState] = useState(savedState)
  const clean = cleaned(kind, value)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (clean === null) return
    onSave(kind === 'licenseNumber' ? { licenseNumber: clean, licenseState: state } : { [kind]: clean })
  }
  return (
    <form className="ph-mini-form" onSubmit={submit}
      onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); onCancel() } }}>
      <SecretInput label={label} hint={HINT[kind]} value={value} numeric={kind !== 'licenseNumber'} onChange={setValue} />
      {kind === 'licenseNumber' && (
        <label><small>State</small>
          <select className="ph-input" value={state} onChange={e => setState(e.target.value)}>
            <option value="">Choose a state</option>
            {Object.entries(US_STATES).map(([code, name]) => <option key={code} value={code}>{name}</option>)}
          </select>
        </label>
      )}
      <div className="ph-panel-actions">
        <Button type="submit" tone="primary" disabled={clean === null}>Save</Button>
        <Button tone="quiet" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  )
}
