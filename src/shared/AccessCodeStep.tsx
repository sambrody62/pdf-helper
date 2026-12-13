import { useId, useState, type FormEvent } from 'react'
import { AiServiceError, checkCode, setAccessCode } from './aiService'
import { Button } from './pdf-ui'

interface Props {
  /** Called with the code once the service has taken it and it is saved. */
  onDone: (code: string) => void
  onCancel: () => void
  /** The line above the box; by default it says why the AI needs a code. */
  intro?: string
}

const WRONG = "That code didn't work. Check it and try again."
const FAILED = "We couldn't check the code right now. Wait a minute and try again."
const WHY = 'The AI needs an access code. Ask the person who set up this app for it. You only type it once on this computer.'

/** Type the AI access code. It checks the code before saving it. Used in a panel, or in the old window. */
export function AccessCodeStep({ onDone, onCancel, intro = WHY }: Props) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const id = useId()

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
    <form className="ph-code-step" onSubmit={e => void submit(e)}>
      <p>{intro}</p>
      <label htmlFor={id}>Access code</label>
      <input id={id} className="ph-input" type="text" autoComplete="off" spellCheck={false} autoFocus value={code}
        onChange={e => setCode(e.target.value)} />
      {problem && <p className="ph-field-error" role="alert">{problem}</p>}
      <div className="ph-panel-actions">
        <Button type="submit" tone="primary" disabled={!code.trim() || busy}>{busy ? 'Checking…' : 'Save code'}</Button>
        <Button tone="quiet" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  )
}
