import { useId, useState, type KeyboardEvent } from 'react'
import { suggest, takeAddresses } from './addresses'
import './email.css'

interface Props {
  to: string[]
  typed: string
  recent: string[]
  onChange: (to: string[]) => void
  onTyped: (text: string) => void
}

/** "To" box: addresses become chips; recent ones are suggested. */
export function AddressInput({ to, typed, recent, onChange, onTyped }: Props) {
  const [bad, setBad] = useState(false)
  const id = useId()

  function commit(text: string) {
    const r = takeAddresses(to, text)
    if (r.to.length !== to.length || r.leftover === '') onChange(r.to)
    onTyped(r.leftover)
    setBad(r.leftover !== '')
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' && typed.trim()) {
      e.preventDefault()
      commit(typed)
    } else if (e.key === 'Backspace' && typed === '' && to.length > 0) {
      onChange(to.slice(0, -1))
    }
  }

  function onType(value: string) {
    setBad(false)
    if (/[\s,;]$/.test(value)) commit(value)
    else onTyped(value)
  }

  const ideas = suggest(recent, typed, to)
  return (
    <div className="email-to">
      <label htmlFor={id}>To</label>
      <div className="email-chips">
        {to.map(a => (
          <span key={a} className="email-chip">
            {a}
            <button type="button" aria-label={`Remove ${a}`} onClick={() => onChange(to.filter(x => x !== a))}>×</button>
          </span>
        ))}
        <input
          id={id}
          type="text"
          inputMode="email"
          autoCapitalize="off"
          spellCheck={false}
          autoComplete="off"
          placeholder={to.length ? '' : 'name@example.com'}
          value={typed}
          aria-invalid={bad}
          aria-describedby={bad ? `${id}-bad` : undefined}
          onChange={e => onType(e.target.value)}
          onKeyDown={onKeyDown}
          onBlur={() => typed.trim() && commit(typed)}
        />
      </div>
      {bad && <p id={`${id}-bad`} className="email-hint-bad">That doesn't look like an email address. Check it and try again.</p>}
      {ideas.length > 0 && (
        <div className="email-ideas" aria-label="Recent addresses">
          {ideas.map(a => (
            <button
              type="button"
              key={a}
              aria-label={`Add ${a}`}
              onMouseDown={e => e.preventDefault() /* keep focus in the box so blur doesn't flag half-typed text */}
              onClick={() => { onChange([...to, a]); onTyped(''); setBad(false) }}
            >
              {a}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
