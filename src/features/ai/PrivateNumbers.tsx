import { useState } from 'react'
import { Button, Icon, IconButton } from '../../shared/pdf-ui'
import { loadDetails, maskNumber, saveDetails, type MyDetails } from '../../shared/myDetails'
import { useNotice } from '../../shared/notice/NoticeContext'
import { NumberEntry, type NumberKind } from './NumberEntry'

const LABEL: Record<NumberKind, string> = {
  ssn: 'Social Security number',
  ein: 'EIN (business tax ID)',
  licenseNumber: "Driver's license number",
}

type Save = (part: Partial<MyDetails>) => void

function NumberRow({ kind, d, save }: { kind: NumberKind; d: MyDetails; save: Save }) {
  const { say } = useNotice()
  const [shown, setShown] = useState(false)
  const [adding, setAdding] = useState(false)
  const label = LABEL[kind]
  const value = d[kind]
  if (adding) {
    return <li><NumberEntry kind={kind} label={label} state={d.licenseState} onCancel={() => setAdding(false)}
      onSave={part => { save(part); setAdding(false) }} /></li>
  }
  if (!value) {
    return <li><span><small>{label}</small>Not added</span>
      <Button tone="quiet" icon="plus" aria-label={`Add ${label}`} onClick={() => setAdding(true)}>Add</Button></li>
  }
  const extra = kind === 'licenseNumber' && d.licenseState ? ` · ${d.licenseState}` : ''
  const cleared = kind === 'licenseNumber' ? { licenseNumber: '', licenseState: '' } : { [kind]: '' }
  const kept = kind === 'licenseNumber' ? { licenseNumber: value, licenseState: d.licenseState } : { [kind]: value }
  const remove = () => {
    save(cleared)
    say({ text: `${label} removed.`, tone: 'info', action: { label: 'Undo', run: () => save(kept) } })
  }
  return (
    <li>
      <span><small>{label} · You typed this</small>
        <span className="ph-secret-value">{shown ? value : maskNumber(value)}{extra}</span></span>
      <Button tone="quiet" aria-pressed={shown} aria-label={`${shown ? 'Hide' : 'Show'} ${label}`}
        onClick={() => setShown(s => !s)}>{shown ? 'Hide' : 'Show'}</Button>
      <IconButton icon="close" tone="quiet" label={`Remove ${label}`} onClick={remove} />
    </li>
  )
}

/**
 * Her SSN, EIN and driver's license, kept in My details on this device. Masked to the last 4.
 * Each save starts from what is saved now, so the details form beside it never loses a change.
 */
export function PrivateNumbers() {
  const [d, setD] = useState<MyDetails>(loadDetails)
  const [error, setError] = useState('')
  const save: Save = part => {
    const next = { ...loadDetails(), ...part }
    if (!saveDetails(next)) { setError("That couldn't be saved on this computer. Check that Chrome isn't in guest mode."); return }
    setError('')
    setD(next)
  }
  return (
    <>
      <h3 className="ph-panel-heading">Private numbers</h3>
      <ul className="ph-rows">
        {(['ssn', 'ein', 'licenseNumber'] as const).map(kind => <NumberRow key={kind} kind={kind} d={d} save={save} />)}
      </ul>
      {error && <p className="ph-field-error" role="alert">{error}</p>}
      <p className="ph-fine"><Icon name="lock" /> Kept only on this device. Never sent anywhere.</p>
    </>
  )
}
