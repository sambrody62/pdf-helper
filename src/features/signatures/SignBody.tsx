import { useEffect, useRef, useState } from 'react'
import { useSavedSignatures } from './useSavedSignatures'
import { SavedItem } from './SavedItem'
import { BackupButtons } from './BackupButtons'
import { DrawPad } from './DrawPad'
import { CameraCapture } from './CameraCapture'
import type { SignatureImage } from './types'
import { useDoc } from '../../shared/DocContext'
import { usePanels } from '../../shared/panels/PanelContext'
import './signatures.css'

interface Props {
  /** The signature box a sign question points at. Only marked on the body until the sign questions arrive. */
  targetBox?: string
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

/** Picking a signature makes it the tool and closes the panel, so she can tap the paper. */
function usePick() {
  const { dispatch } = useDoc()
  const { close } = usePanels()
  return (img: SignatureImage) => {
    dispatch({ type: 'setTool', tool: { kind: 'signature', dataUrl: img.dataUrl, aspect: img.aspect } })
    close()
  }
}

/** Focus moves to the new view when it changes, but not on first show: the edge panel takes it then. */
function useFocusOnViewChange(view: View) {
  const box = useRef<HTMLDivElement>(null)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    box.current?.focus()
  }, [view])
  return box
}

/** The Sign panel's body: saved signatures, draw, camera and backups. The edge panel closes it. */
export function SignBody({ targetBox }: Props) {
  const saved = useSavedSignatures()
  const onPick = usePick()
  const [view, setView] = useState<View>('list')
  const [message, setMessage] = useState<Message>(null)
  const [unsaved, setUnsaved] = useState<SignatureImage | null>(null)
  const box = useFocusOnViewChange(view)

  const keepNew = async (img: SignatureImage) => {
    const name = nextName((saved.list ?? []).map(s => s.name))
    if (await saved.add({ ...img, name, created: new Date().toISOString() })) { onPick(img); return }
    setUnsaved(img)
    setView('list')
  }

  return (
    <div ref={box} tabIndex={-1} className={view === 'camera' ? 'sig-body sig-body-wide' : 'sig-body'} data-target-box={targetBox}>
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
      <div className="sig-options">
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
