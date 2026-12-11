import { useState, type FormEvent } from 'react'
import { AiServiceError, checkCode, setAccessCode } from './aiService'
import { Dialog } from './Dialog'

interface Props {
  /** Called with the code once the service has taken it and it is saved. */
  onDone: (code: string) => void
  onCancel: () => void
}

const WRONG = "That code didn't work. Check it and try again."
const FAILED = "We couldn't check the code right now. Wait a minute and try again."

/** Small window to type the AI access code. It checks the code before saving it. */
export function AccessCodeDialog({ onDone, onCancel }: Props) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const clean = code.trim()
    if (!clean || busy) return
    setBusy(true)
    setProblem(null)
    try {
      if (await checkCode(clean)) {
        setAccessCode(clean)
        onDone(clean)
        return
      }
      setProblem(WRONG)
    } catch (err) {
      setProblem(err instanceof AiServiceError ? err.message : FAILED)
    }
    setBusy(false)
  }

  return (
    <Dialog title="Access code" onClose={onCancel}>
      <form className="dlg-form" onSubmit={submit}>
        <p className="dlg-note">The AI needs an access code. Ask the person who set up this app for it.
          You only type it once on this Chromebook.</p>
        <label>
          Access code
          <input type="text" autoComplete="off" spellCheck={false} value={code}
            onChange={e => setCode(e.target.value)} />
        </label>
        {problem && <p className="dlg-error" role="alert">{problem}</p>}
        <div className="dlg-actions">
          <button type="button" onClick={onCancel}>Cancel</button>
          <button type="submit" className="primary" disabled={!code.trim() || busy}>
            {busy ? 'Checking…' : 'Save code'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
