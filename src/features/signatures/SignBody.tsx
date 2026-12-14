import { Button } from '../../shared/pdf-ui'
import { useEffect, useRef, useState } from 'react'
import { useSavedSignatures } from './useSavedSignatures'
import { SavedItem } from './SavedItem'
import { BackupButtons } from './BackupButtons'
import { DrawPad } from './DrawPad'
import { CameraCapture } from './CameraCapture'
import { TypeName } from './TypeName'
import type { SignatureImage } from './types'
import { useDoc } from '../../shared/DocContext'
import { useNotice } from '../../shared/notice/NoticeContext'
import { signatureOnBox } from '../../shared/overlayForTool'
import { usePanels } from '../../shared/panels/PanelContext'
import { pageAspect } from '../../shared/pdfjs'
import { signBoxes } from '../../shared/signDateBoxes'
import { useFormFields, useSignLines } from '../../shared/useFormFields'
import './signatures.css'

interface Props {
  /** The signature line or box a sign question points at: the picked signature goes there. */
  targetBox?: string
}

type View = 'list' | 'draw' | 'camera' | 'type'
type Message = { text: string; isError: boolean } | null

const NOT_KEPT = "We couldn't keep that signature for next time. You can still use it now."

/** "Signature N" with a number no saved signature uses yet. */
function nextName(names: string[]): string {
  const used = new Set(names)
  let n = names.length + 1
  while (used.has(`Signature ${n}`)) n++
  return `Signature ${n}`
}

/** A US Letter page, for a page whose size can't be read. */
const LETTER = 612 / 792
const PLACED = 'Signature added. Drag it to move it.'

/** The place to sign that a sign question (or Sign on a photo line) points at, and the page it is on. */
function useTarget(targetBox: string | undefined) {
  const { state } = useDoc()
  const fields = useFormFields() ?? []
  const all = signBoxes(fields, useSignLines() ?? [])
  const sign = targetBox ? all.find(b => b.name === targetBox) ?? fields.find(f => f.photo && f.name === targetBox) : undefined
  const page = sign && state.doc?.pages.find(p => p.source === sign.source)
  return sign && page ? { sign, pageId: page.id } : null
}

/**
 * Picking a signature closes the panel. From a sign question it goes on that line; otherwise it becomes
 * the tool, so she taps the paper where it goes.
 */
function usePick(targetBox: string | undefined) {
  const { pdf, dispatch } = useDoc()
  const { close } = usePanels()
  const { say } = useNotice()
  const target = useTarget(targetBox)
  return async (img: SignatureImage) => {
    if (!target) {
      dispatch({ type: 'setTool', tool: { kind: 'signature', dataUrl: img.dataUrl, aspect: img.aspect } })
      close()
      return
    }
    const aspect = pdf ? await pageAspect(pdf, target.sign.source).catch(() => LETTER) : LETTER
    const overlay = signatureOnBox(target.sign.box, target.pageId, img.dataUrl, img.aspect, aspect)
    dispatch({ type: 'addOverlay', overlay })
    dispatch({ type: 'selectOverlay', id: overlay.id })
    close()
    say({ text: PLACED, tone: 'success', keep: true })
  }
}

/**
 * Focus moves to the new view when it changes, unless the view put it somewhere inside itself;
 * not on first show: the edge panel takes it then.
 */
function useFocusOnViewChange(view: View) {
  const box = useRef<HTMLDivElement>(null)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    if (!box.current?.contains(document.activeElement)) box.current?.focus()
  }, [view])
  return box
}

/** The Sign panel's body: saved signatures, draw, camera, typed name and backups. The edge panel closes it. */
export function SignBody({ targetBox }: Props) {
  const saved = useSavedSignatures()
  const pick = usePick(targetBox)
  const onPick = (img: SignatureImage) => void pick(img)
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
      {view === 'type' && <TypeName onDone={keepNew} onBack={() => setView('list')} />}
      {view === 'list' && unsaved && (
        <div className="sig-row">
          <p role="alert" className="sig-error">{NOT_KEPT}</p>
          <Button tone="primary" onClick={() => onPick(unsaved)}>Use it anyway</Button>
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
        <Button tone="primary" onClick={() => setView('draw')}>Draw it</Button>
        <Button onClick={() => setView('camera')}>Use the camera</Button>
        <Button onClick={() => setView('type')}>Type your name</Button>
      </div>
      <h3>Keep them safe</h3>
      <BackupButtons saved={saved} onMessage={(text, isError) => setMessage({ text, isError })} />
      {message && (message.isError
        ? <p role="alert" className="sig-error">{message.text}</p>
        : <p role="status">{message.text}</p>)}
    </>
  )
}
