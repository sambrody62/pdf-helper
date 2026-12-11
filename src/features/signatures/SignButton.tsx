import { useRef, useState } from 'react'
import { useDoc } from '../../shared/DocContext'
import { SignPanel } from './SignPanel'
import type { SignatureImage } from './types'
import './signatures.css'

/** Toolbar "Sign" button: pick or add a signature, then tap the page to place it. */
export function SignButton() {
  const { state, dispatch } = useDoc()
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const signing = state.tool.kind === 'signature'

  const close = () => { setOpen(false); button.current?.focus() }
  const pick = (img: SignatureImage) => {
    dispatch({ type: 'setTool', tool: { kind: 'signature', dataUrl: img.dataUrl, aspect: img.aspect } })
    close()
  }

  return (
    <>
      <button ref={button} type="button" aria-pressed={signing} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        Sign
      </button>
      {open && <SignPanel onPick={pick} onClose={close} />}
    </>
  )
}
