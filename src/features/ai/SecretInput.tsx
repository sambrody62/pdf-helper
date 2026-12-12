import { useState } from 'react'
import { maskNumber } from '../../shared/myDetails'

interface Props {
  label: string
  value: string
  onChange: (value: string) => void
}

/** A private number: shown as •••-••-1234 until she taps "Show". */
export function SecretInput({ label, value, onChange }: Props) {
  const [shown, setShown] = useState(!value)
  // After "Show", the box takes the place of the button, so keyboard focus moves into it.
  const [revealed, setRevealed] = useState(false)
  if (!shown) {
    return (
      <div className="ai-field">
        <span className="ai-label">{label}</span>
        <div className="ai-secret">
          <span className="ai-masked">{maskNumber(value)}</span>
          <button type="button" aria-label={`Show ${label}`} onClick={() => { setShown(true); setRevealed(true) }}>Show</button>
        </div>
      </div>
    )
  }
  return (
    <label>
      {label}
      <input type="text" autoFocus={revealed} autoComplete="off" spellCheck={false} value={value} onChange={e => onChange(e.target.value)} />
    </label>
  )
}
