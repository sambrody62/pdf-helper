import { useState } from 'react'
import { US_STATES } from '../../shared/usStates'
import { loadDetails, saveDetails, type MyDetails } from '../../shared/myDetails'
import { SecretInput } from './SecretInput'

type Key = keyof MyDetails
type Set = (key: Key, value: string) => void
interface Row { key: Key; label: string; type?: string }

const NAME: Row[] = [{ key: 'firstName', label: 'First name' }, { key: 'middleName', label: 'Middle name' }, { key: 'lastName', label: 'Last name' }]
const PLACE: Row[] = [{ key: 'street', label: 'Street address' }, { key: 'apt', label: 'Apartment or unit' }, { key: 'city', label: 'City' }]
const REACH: Row[] = [{ key: 'phone', label: 'Phone', type: 'tel' }, { key: 'email', label: 'Email', type: 'email' }]

function Inputs({ rows, d, set }: { rows: Row[]; d: MyDetails; set: Set }) {
  return rows.map(r => (
    <label key={r.key}>
      {r.label}
      <input type={r.type ?? 'text'} value={d[r.key]} onChange={e => set(r.key, e.target.value)} />
    </label>
  ))
}

function StatePicker({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label>
      {label}
      <select value={value} onChange={e => onChange(e.target.value)}>
        <option value="">Choose a state</option>
        {Object.entries(US_STATES).map(([code, name]) => <option key={code} value={code}>{name}</option>)}
      </select>
    </label>
  )
}

function PrivateNumbers({ d, set }: { d: MyDetails; set: Set }) {
  return (
    <fieldset className="ai-group">
      <legend>Private numbers (you can leave these empty)</legend>
      <p className="ai-note">Kept only on this computer. Never sent anywhere.</p>
      <SecretInput label="Social Security number" value={d.ssn} onChange={v => set('ssn', v)} />
      <SecretInput label="EIN (business tax ID)" value={d.ein} onChange={v => set('ein', v)} />
      <SecretInput label="Driver's license number" value={d.licenseNumber} onChange={v => set('licenseNumber', v)} />
      <StatePicker label="Driver's license state" value={d.licenseState} onChange={v => set('licenseState', v)} />
    </fieldset>
  )
}

/** Her saved info in parts. Saving closes it; `onSaved` runs after a good save. */
export function DetailsForm({ onClose, onSaved = onClose }: { onClose: () => void; onSaved?: () => void }) {
  const [d, setD] = useState<MyDetails>(loadDetails)
  const [error, setError] = useState('')
  const set: Set = (key, value) => setD(prev => ({ ...prev, [key]: value }))
  const save = () => {
    if (saveDetails(d)) onSaved()
    else setError("Your details couldn't be saved on this computer. Check that Chrome isn't in guest mode.")
  }
  return (
    <form className="ai-form" onSubmit={e => { e.preventDefault(); save() }}>
      <p className="ai-note">These are kept on this computer. “Fill with AI” sends them to the AI to fill a form, but never your private numbers.</p>
      <Inputs rows={NAME} d={d} set={set} />
      <Inputs rows={PLACE} d={d} set={set} />
      <StatePicker label="State" value={d.state} onChange={v => set('state', v)} />
      <Inputs rows={[{ key: 'zip', label: 'ZIP code' }, ...REACH]} d={d} set={set} />
      <label>
        Date of birth
        <input type="date" value={d.birthday} onChange={e => set('birthday', e.target.value)} />
      </label>
      <PrivateNumbers d={d} set={set} />
      <label>
        Other things to know
        <textarea rows={4} value={d.other} onChange={e => set('other', e.target.value)} />
      </label>
      {error && <p className="ai-error" role="alert">{error}</p>}
      <div className="ai-actions">
        <button type="button" onClick={onClose}>Cancel</button>
        <button type="submit" className="primary">Save</button>
      </div>
    </form>
  )
}
