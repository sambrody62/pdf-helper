import { useRef, useState } from 'react'
import { useDoc } from '../../shared/DocContext'
import { SignPanel } from './SignPanel'
import type { SignatureImage } from './types'
import './signatures.css'

/** The Sign window without a button: pick or add a signature, then tap the page to place it. */
export function SignDialogHost({ onClose }: { onClose: () => void }) {
  const { dispatch } = useDoc()
  const pick = (img: SignatureImage) => {
    dispatch({ type: 'setTool', tool: { kind: 'signature', dataUrl: img.dataUrl, aspect: img.aspect } })
    onClose()
  }
  return <SignPanel onPick={pick} onClose={onClose} />
}

/** "Sign" button plus its window. */
export function SignButton() {
  const { state } = useDoc()
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const close = () => { setOpen(false); button.current?.focus() }

  return (
    <>
      <button ref={button} type="button" aria-pressed={state.tool.kind === 'signature'} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        Sign
      </button>
      {open && <SignDialogHost onClose={close} />}
    </>
  )
}
