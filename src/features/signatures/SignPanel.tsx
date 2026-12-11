import { useEffect, useRef, useState } from 'react'
import { useSavedSignatures } from './useSavedSignatures'
import { SavedItem } from './SavedItem'
import { BackupButtons } from './BackupButtons'
import { DrawPad } from './DrawPad'
import { CameraCapture } from './CameraCapture'
import type { SignatureImage } from './types'
import './signatures.css'

interface Props {
  onPick: (img: SignatureImage) => void
  onClose: () => void
}

type View = 'list' | 'draw' | 'camera'
type Message = { text: string; isError: boolean } | null

const NOT_KEPT = "We couldn't keep that signature for next time. You can still use it now."

/** "Signature N" with a number no saved signature uses yet. */
function nextName(names: string[]): string {
  const used = new Set(names)
  let n = names.length + 1
  while (used.has(`Signature ${n}`)) n++
  return `Signature ${n}`
}

/** Escape closes the panel wherever focus is, and goes no further. */
function useEscape(onClose: () => void) {
  const latest = useRef(onClose)
  useEffect(() => { latest.current = onClose })
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      latest.current()
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [])
}

export function SignPanel({ onPick, onClose }: Props) {
  const saved = useSavedSignatures()
  const [view, setView] = useState<View>('list')
  const [message, setMessage] = useState<Message>(null)
  const [unsaved, setUnsaved] = useState<SignatureImage | null>(null)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => { box.current?.focus() }, [view])
  useEscape(onClose)

  const keepNew = async (img: SignatureImage) => {
    const name = nextName((saved.list ?? []).map(s => s.name))
    if (await saved.add({ ...img, name, created: new Date().toISOString() })) { onPick(img); return }
    setUnsaved(img)
    setView('list')
  }

  return (
    <div className="sig-backdrop">
      <div ref={box} className={view === 'camera' ? 'sig-panel sig-panel-wide' : 'sig-panel'} role="dialog" aria-modal="true" aria-labelledby="sig-title" tabIndex={-1}>
        <div className="sig-head">
          <h2 id="sig-title">Sign</h2>
          <button type="button" onClick={onClose}>Close</button>
        </div>
        {view === 'draw' && <DrawPad onDone={keepNew} onBack={() => setView('list')} />}
        {view === 'camera' && <CameraCapture onDone={keepNew} onBack={() => setView('list')} />}
        {view === 'list' && unsaved && (
          <div className="sig-row">
            <p role="alert" className="sig-error">{NOT_KEPT}</p>
            <button type="button" className="primary" onClick={() => onPick(unsaved)}>Use it anyway</button>
          </div>
        )}
        {view === 'list' && (
          <ListView saved={unsaved ? { ...saved, error: null } : saved} message={message} setMessage={setMessage} onPick={onPick} setView={setView} />
        )}
      </div>
    </div>
  )
}

interface ListProps {
  saved: ReturnType<typeof useSavedSignatures>
  message: Message
  setMessage: (m: Message) => void
  onPick: (img: SignatureImage) => void
  setView: (v: View) => void
}

function ListView({ saved, message, setMessage, onPick, setView }: ListProps) {
  const { list, error } = saved
  return (
    <>
      <h3>Your signatures</h3>
      {list === null && <p>Loading…</p>}
      {list?.length === 0 && <p>No saved signatures yet. Add one below.</p>}
      {list && list.length > 0 && (
        <ul className="sig-list">
          {list.map(sig => (
            <SavedItem key={sig.id} sig={sig}
              onUse={() => onPick({ dataUrl: sig.dataUrl, aspect: sig.aspect })}
              onRename={name => void saved.rename(sig.id, name)}
              onDelete={() => void saved.remove(sig.id)} />
          ))}
        </ul>
      )}
      {error && <p role="alert" className="sig-error">{error}</p>}
      <h3>Add a signature</h3>
      <div className="sig-row">
        <button type="button" className="primary" onClick={() => setView('draw')}>Draw it</button>
        <button type="button" onClick={() => setView('camera')}>Use the camera</button>
      </div>
      <h3>Keep them safe</h3>
      <BackupButtons saved={saved} onMessage={(text, isError) => setMessage({ text, isError })} />
      {message && (message.isError
        ? <p role="alert" className="sig-error">{message.text}</p>
        : <p role="status">{message.text}</p>)}
    </>
  )
}
