import { useState } from 'react'
import { check, setAccessCode } from './aiService'

interface Props { open: boolean; onDone: () => void; onCancel: () => void }

/**
 * STUB FOR INTEGRATION. Asks for the access code the first time she uses the AI.
 * The docs agent's real src/shared/AccessCodeDialog.tsx replaces this file; keep the props the same.
 */
export function AccessCodeDialog({ open, onDone, onCancel }: Props) {
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  if (!open) return null
  const save = async () => {
    if (!(await check(code.trim()))) return setError("That code didn't work. Check it and type it again.")
    setAccessCode(code.trim())
    onDone()
  }
  return (
    <div className="ai-backdrop">
      <div className="ai-dialog" role="dialog" aria-modal="true" aria-label="Access code">
        <h2>Type your access code</h2>
        <form className="ai-form" onSubmit={e => { e.preventDefault(); void save() }}>
          <label>
            Access code
            <input type="text" autoFocus autoComplete="off" value={code} onChange={e => setCode(e.target.value)} />
          </label>
          {error && <p className="ai-error" role="alert">{error}</p>}
          <div className="ai-actions">
            <button type="button" onClick={onCancel}>Cancel</button>
            <button type="submit" className="primary" disabled={!code.trim()}>Save</button>
          </div>
        </form>
      </div>
    </div>
  )
}
