import { useCallback, useState } from 'react'
import { AiDialog } from './AiDialog'
import { loadDetails, saveDetails, type MyDetails } from './details'
import { useHelperOnline } from './useHelperOnline'

const ROWS: { key: keyof MyDetails; label: string; type?: string }[] = [
  { key: 'name', label: 'Full name' },
  { key: 'address', label: 'Address' },
  { key: 'phone', label: 'Phone', type: 'tel' },
  { key: 'email', label: 'Email', type: 'email' },
  { key: 'birthday', label: 'Birthday' },
]

function DetailsForm({ onClose }: { onClose: () => void }) {
  const [d, setD] = useState<MyDetails>(loadDetails)
  const [error, setError] = useState('')
  const online = useHelperOnline()
  const set = (key: keyof MyDetails, value: string) => setD(prev => ({ ...prev, [key]: value }))
  const save = () => {
    if (saveDetails(d)) onClose()
    else setError("Your details couldn't be saved on this Chromebook. Check that Chrome isn't in guest mode.")
  }
  return (
    <form className="ai-form" onSubmit={e => { e.preventDefault(); save() }}>
      <p className="ai-note">The AI uses these to fill in forms. They stay on this Chromebook.</p>
      {online === false && (
        <p className="ai-note">
          “Fill with AI” needs the AI helper, and it's off right now. Open the Terminal app to turn it on.
        </p>
      )}
      {ROWS.map(r => (
        <label key={r.key}>
          {r.label}
          <input type={r.type ?? 'text'} value={d[r.key]} onChange={e => set(r.key, e.target.value)} />
        </label>
      ))}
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

export function MyDetailsButton() {
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>My details</button>
      {open && (
        <AiDialog title="My details" onClose={close}>
          <DetailsForm onClose={close} />
        </AiDialog>
      )}
    </>
  )
}
