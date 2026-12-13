import { useId, useState } from 'react'
import { Button } from '../../shared/pdf-ui'
import { US_STATES } from '../../shared/usStates'
import { loadDetails, saveDetails, type MyDetails } from '../../shared/myDetails'
import { DETAIL_FIELDS, type DetailField, type DetailKey } from './detailFields'

function Input({ field, value, focus, onChange }: { field: DetailField; value: string; focus: boolean; onChange: (v: string) => void }) {
  const id = useId()
  const common = { id, className: 'ph-input', autoFocus: focus, value }
  return (
    <label htmlFor={id}>
      {field.label}
      {field.type === 'state' ? (
        <select {...common} onChange={e => onChange(e.target.value)}>
          <option value="">Choose a state</option>
          {Object.entries(US_STATES).map(([code, name]) => <option key={code} value={code}>{name}</option>)}
        </select>
      ) : field.type === 'long' ? (
        <textarea {...common} rows={3} onChange={e => onChange(e.target.value)} />
      ) : (
        <input {...common} type={field.type} onChange={e => onChange(e.target.value)} />
      )}
    </label>
  )
}

interface Props {
  onClose: () => void
  /** Runs after a good save; closes by default. */
  onSaved?: () => void
  /** The box the keyboard starts in. */
  focus?: DetailKey
}

/**
 * Her saved info in parts. Private numbers are not here (see PrivateNumbers): saving keeps
 * whatever numbers are saved at that moment.
 */
export function DetailsForm({ onClose, onSaved = onClose, focus = 'firstName' }: Props) {
  const [d, setD] = useState<MyDetails>(loadDetails)
  const [error, setError] = useState('')
  const set = (key: DetailKey, value: string) => setD(prev => ({ ...prev, [key]: value }))
  const save = () => {
    const now = loadDetails()
    const numbers = { ssn: now.ssn, ein: now.ein, licenseNumber: now.licenseNumber, licenseState: now.licenseState }
    if (saveDetails({ ...d, ...numbers })) onSaved()
    else setError("Your details couldn't be saved on this computer. Check that Chrome isn't in guest mode.")
  }
  return (
    <form className="ai-form ph-mini-form" onSubmit={e => { e.preventDefault(); save() }}
      onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }}>
      <p className="ai-note">These are kept on this computer. Fill sends them to the AI to fill a form, but never your private numbers.</p>
      {DETAIL_FIELDS.map(f => <Input key={f.key} field={f} value={d[f.key]} focus={f.key === focus} onChange={v => set(f.key, v)} />)}
      {error && <p className="ph-field-error" role="alert">{error}</p>}
      <div className="ph-panel-actions">
        <Button type="submit" tone="primary">Save</Button>
        <Button tone="quiet" onClick={onClose}>Cancel</Button>
      </div>
    </form>
  )
}
