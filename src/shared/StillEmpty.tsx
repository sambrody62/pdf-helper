import { useState, type ReactNode } from 'react'
import { Dialog } from './Dialog'
import { useDoc } from './DocContext'
import { hasValue } from './docReducer'
import { focusBox } from './focusBox'
import type { AskedBox, OpenDoc } from './types'

/** Boxes the AI asked about, or she left for later, that still have no answer. */
export function stillEmpty(doc: OpenDoc): AskedBox[] {
  const named = new Map(doc.askedFields.map(b => [b.name, b]))
  const later = doc.laterFields.filter(n => !named.has(n)).map(name => ({ name, label: name }))
  return [...doc.askedFields, ...later].filter(b => !hasValue(doc.fields[b.name]))
}

const title = (n: number) => (n === 1 ? '1 box is still empty' : `${n} boxes are still empty`)

/** Scroll to the box and put the cursor in it, once the window that covered it has closed. */
export function jumpTo(box: AskedBox) {
  setTimeout(() => {
    focusBox(box.name, box.pageId)
    document.querySelector<HTMLElement>(`[data-field="${box.name.replace(/["\\]/g, '\\$&')}"]`)?.focus()
  }, 0)
}

interface Props { boxes: AskedBox[]; anyway: string; onAnyway: () => void; onJump: (b: AskedBox) => void; onClose: () => void }

function StillEmptyDialog({ boxes, anyway, onAnyway, onJump, onClose }: Props) {
  return (
    <Dialog title={title(boxes.length)} onClose={onClose}>
      <p className="dlg-note">Tap one to fill it in now.</p>
      <ul className="dlg-boxes">
        {boxes.map(b => <li key={b.name}><button type="button" onClick={() => onJump(b)}>{b.label}</button></li>)}
      </ul>
      <div className="dlg-actions">
        <button type="button" onClick={onClose}>Go back</button>
        <button type="button" className="primary" onClick={onAnyway}>{anyway}</button>
      </div>
    </Dialog>
  )
}

/**
 * Before Save or Email: `check` goes straight on when nothing is left empty;
 * otherwise `dialog` lists the empty boxes, with `anyway` (e.g. "Save anyway") to go on.
 * `onStop` runs when she goes back or jumps to a box instead.
 */
export function useStillEmpty(anyway: string, go: () => void, onStop?: () => void): { check: () => void; dialog: ReactNode } {
  const { state } = useDoc()
  const [boxes, setBoxes] = useState<AskedBox[] | null>(null)
  const check = () => {
    const empty = state.doc ? stillEmpty(state.doc) : []
    if (empty.length) setBoxes(empty)
    else go()
  }
  const close = () => setBoxes(null)
  const dialog = boxes && (
    <StillEmptyDialog boxes={boxes} anyway={anyway} onClose={() => { close(); onStop?.() }}
      onAnyway={() => { close(); go() }}
      onJump={b => { close(); onStop?.(); jumpTo(b) }} />
  )
  return { check, dialog }
}
