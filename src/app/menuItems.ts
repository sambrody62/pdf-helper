import type { MenuItem } from '../shared/pdf-ui'
import type { PanelRequest } from '../shared/panels/types'

interface Wiring {
  pick: () => void
  takePicture: () => void
  askClose: () => void
  showPanel: (p: PanelRequest, opener: HTMLElement | null) => void
  /** This form has instructions or notes, so the item names what is there. */
  hasNotes: boolean
  /** Undo for the last Fill, while there is one to undo. */
  undoFill?: () => void
}

/** The ••• list. Pages, notes, You and Help open their panels; the picture item opens the photo steps (asking first about unsaved changes). "Undo last Fill" shows while there is one. */
export function menuItems({ pick, takePicture, askClose, showPanel, hasNotes, undoFill }: Wiring): MenuItem[] {
  return [
    { id: 'open', label: 'Open', icon: 'folder', onPick: pick },
    { id: 'photo', label: 'Take a picture of a paper form', icon: 'camera', onPick: takePicture },
    { id: 'close', label: 'Close PDF', icon: 'close', onPick: askClose },
    // The item goes away once used, so focus goes back to More.
    ...(undoFill ? [{ id: 'undo-fill', label: 'Undo last Fill', icon: 'rotate' as const, onPick: (opener: HTMLElement | null) => { undoFill(); opener?.focus() } }] : []),
    { id: 'pages', label: 'Pages', icon: 'pages', onPick: opener => showPanel({ id: 'pages' }, opener) },
    { id: 'notes', label: hasNotes ? 'Instructions and notes' : 'Add instructions', icon: 'file', onPick: opener => showPanel({ id: 'notes' }, opener) },
    { id: 'you', label: 'You · details & papers', icon: 'user', onPick: opener => showPanel({ id: 'you' }, opener) },
    { id: 'help', label: 'Help', icon: 'help', onPick: opener => showPanel({ id: 'help' }, opener) },
  ]
}
