import { Button } from '../../shared/pdf-ui'
import { useEffect, useRef, useState } from 'react'
import { loadDetails } from '../../shared/myDetails'
import { addTypedFonts, typedSignature } from './canvasGlue'
import { STYLES, canWrite, cleanName, lastStyle, rememberStyle, type StyleId, type TypedStyle } from './typedStyles'
import type { SignatureImage } from './types'
import './signatures.css'

interface Props {
  onDone: (img: SignatureImage) => void
  onBack: () => void
}

const CANT_DRAW = "We couldn't write your name. Try again, or draw it."
const CANT_WRITE = "We can't write some of these letters. Please draw it."
const WARNING = "A typed name may not be accepted everywhere. Draw it if you're not sure."

/** Her first and last name from My details, if she saved them. */
function savedName(): string {
  const { firstName, lastName } = loadDetails()
  return cleanName(`${firstName} ${lastName}`)
}

/** Preview letter size: 34 px, smaller for a long name so all of it shows. */
const previewSize = (name: string) => `${Math.max(16, Math.min(34, 520 / name.length))}px`

interface ChoiceProps { style: TypedStyle; name: string; last: boolean; busy: boolean; onPick: () => void }

function Choice({ style, name, last, busy, onPick }: ChoiceProps) {
  return (
    <button type="button" aria-busy={busy || undefined} onClick={onPick}
      className={last ? 'sig-style sig-style--last' : 'sig-style'}>
      <span className="sig-style-name" aria-hidden="true"
        style={{ fontFamily: `"${style.family}"`, fontSize: previewSize(name) }}>{name}</span>
      <span className="sig-style-label">{style.label}{last && ', your last pick'}</span>
    </button>
  )
}

/** She types her name and taps the handwriting style she likes; that one is drawn and used. */
export function TypeName({ onDone, onBack }: Props) {
  const [typed, setTyped] = useState(savedName)
  const [last] = useState(lastStyle)
  const [busy, setBusy] = useState<StyleId | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => { addTypedFonts(); input.current?.focus() }, [])
  const name = cleanName(typed)
  const usable = STYLES.filter(s => canWrite(s, name))

  const pick = async (style: TypedStyle) => {
    if (busy) return
    setBusy(style.id)
    setProblem(null)
    const img = await typedSignature(name, style)
    setBusy(null)
    if (!img) { setProblem(CANT_DRAW); return }
    rememberStyle(style.id)
    onDone(img)
  }

  return (
    <div className="sig-step">
      <label className="sig-field">
        Your name
        <input ref={input} className="ph-input" value={typed} maxLength={60} autoComplete="name"
          onChange={e => { setTyped(e.target.value); setProblem(null) }} />
      </label>
      {!name && <p>Type your name to see it written.</p>}
      {name && usable.length === 0 && <p role="status">{CANT_WRITE}</p>}
      {usable.length > 0 && <p>Tap the one you like.</p>}
      {usable.length > 0 && (
        <div className="sig-styles">
          {usable.map(style => (
            <Choice key={style.id} style={style} name={name} last={style.id === last}
              busy={busy === style.id} onPick={() => void pick(style)} />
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
