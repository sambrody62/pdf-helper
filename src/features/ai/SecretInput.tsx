import { useId, useState } from 'react'
import { Button } from '../../shared/pdf-ui'

interface Props {
  label: string
  /** Shown small after the label, like "9 numbers". */
  hint?: string
  value: string
  numeric: boolean
  onChange: (value: string) => void
}

/** A box for a private number: dots until she taps Show. */
export function SecretInput({ label, hint, value, numeric, onChange }: Props) {
  const [shown, setShown] = useState(false)
  const id = useId()
  return (
    <div className="ph-secret-field">
      <label htmlFor={id}><small>{label}{hint ? ` · ${hint}` : ''}</small></label>
      <span className="ph-secret">
        <input id={id} className="ph-input" type={shown ? 'text' : 'password'} inputMode={numeric ? 'numeric' : 'text'}
          autoComplete="off" spellCheck={false} autoFocus data-1p-ignore value={value} onChange={e => onChange(e.target.value)} />
        <Button tone="quiet" aria-pressed={shown} onClick={() => setShown(s => !s)}>{shown ? 'Hide' : 'Show'}</Button>
      </span>
    </div>
  )
}
