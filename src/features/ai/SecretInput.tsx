import { useId, useState } from 'react'
import { Button } from '../../shared/pdf-ui'

interface Props {
  label: string
  /** Shown small after the label, like "9 numbers". */
  hint?: string
  /** The label is read out but not shown (a question card's title already says it). */
  labelHidden?: boolean
  value: string
  numeric: boolean
  onChange: (value: string) => void
  /** Enter in the box. */
  onEnter?: () => void
}

/**
 * A box for a private number: dots until she taps Show. It is a text box drawn as dots, never a password box,
 * so the browser does not offer to save the number as a password (and sync it).
 */
export function SecretInput({ label, hint, labelHidden, value, numeric, onChange, onEnter }: Props) {
  const [shown, setShown] = useState(false)
  const id = useId()
  return (
    <div className="ph-secret-field">
      {!labelHidden && <label htmlFor={id}><small>{label}{hint ? ` · ${hint}` : ''}</small></label>}
      <span className="ph-secret">
        <input id={id} className="ph-input" type="text" data-masked={shown ? undefined : ''} inputMode={numeric ? 'numeric' : 'text'}
          autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} autoFocus data-1p-ignore data-lpignore="true"
          aria-label={labelHidden ? label : undefined} value={value} onChange={e => onChange(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && onEnter) { e.preventDefault(); onEnter() } }} />
        <Button tone="quiet" aria-pressed={shown} onClick={() => setShown(s => !s)}>{shown ? 'Hide' : 'Show'}</Button>
      </span>
    </div>
  )
}
