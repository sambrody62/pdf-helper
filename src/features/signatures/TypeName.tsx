import { Button } from '../../shared/pdf-ui'
import { useState } from 'react'
import { loadDetails } from '../../shared/myDetails'
import { typedSignature } from './canvasGlue'
import { STYLES, lastStyle, rememberStyle, type TypedStyle } from './typedStyles'
import type { SignatureImage } from './types'
import './signatures.css'

interface Props {
  onDone: (img: SignatureImage) => void
  onBack: () => void
}

const CANT_DRAW = "We couldn't write your name. Try again, or draw it."
const WARNING = "A typed name may not be accepted everywhere. Draw it if you're not sure."

/** Her first and last name from My details, if she saved them. */
function savedName(): string {
  const { firstName, lastName } = loadDetails()
  return [firstName, lastName].map(s => s.trim()).filter(Boolean).join(' ')
}

/** She types her name and taps the handwriting style she likes; that one is drawn and used. */
export function TypeName({ onDone, onBack }: Props) {
  const [name, setName] = useState(savedName)
  const [last] = useState(lastStyle)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  const pick = async (style: TypedStyle) => {
    setBusy(true)
    setProblem(null)
    const img = await typedSignature(name.trim(), style.family)
    setBusy(false)
    if (!img) { setProblem(CANT_DRAW); return }
    rememberStyle(style.id)
    onDone(img)
  }

  return (
    <div className="sig-step">
      <label className="sig-field">
        Your name
        <input className="ph-input" value={name} maxLength={60} autoComplete="name"
          onChange={e => { setName(e.target.value); setProblem(null) }} />
      </label>
      <p>{name.trim() ? 'Tap the one you like.' : 'Type your name to see it written.'}</p>
      {name.trim() && (
        <div className="sig-styles">
          {STYLES.map(style => (
            <button key={style.id} type="button" disabled={busy} onClick={() => void pick(style)}
              className={style.id === last ? 'sig-style sig-style--last' : 'sig-style'}>
              <span className="sig-style-name" aria-hidden="true" style={{ fontFamily: `"${style.family}"` }}>{name.trim()}</span>
              <span className="sig-style-label">{style.label}{style.id === last && ', your last pick'}</span>
            </button>
          ))}
        </div>
      )}
      <p className="sig-note">{WARNING}</p>
      {problem && <p role="alert" className="sig-error">{problem}</p>}
      <div className="sig-row">
        <Button onClick={onBack}>Back</Button>
      </div>
    </div>
  )
}
