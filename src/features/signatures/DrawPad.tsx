import { useState } from 'react'
import { usePad } from './usePad'
import { drawPadToSignature } from './canvasGlue'
import type { SignatureImage } from './types'
import './signatures.css'

interface Props {
  onDone: (img: SignatureImage) => void
  onBack: () => void
}

export function DrawPad({ onDone, onBack }: Props) {
  const { canvas, handlers, hasInk, clear } = usePad()
  const [problem, setProblem] = useState<string | null>(null)

  const use = () => {
    const img = canvas.current && drawPadToSignature(canvas.current)
    if (img) onDone(img)
    else setProblem('Draw your signature in the box first.')
  }

  return (
    <div className="sig-step">
      <p>Sign with your finger, a pen or the trackpad.</p>
      <canvas
        ref={canvas}
        className="sig-pad"
        role="img"
        aria-label="Draw your signature here"
        {...handlers}
        onPointerDown={e => { setProblem(null); handlers.onPointerDown(e) }}
      />
      {problem && <p role="alert" className="sig-error">{problem}</p>}
      <div className="sig-row">
        <button type="button" className="primary" onClick={use} disabled={!hasInk}>Use this</button>
        <button type="button" onClick={clear}>Clear</button>
        <button type="button" onClick={onBack}>Back</button>
      </div>
    </div>
  )
}
