import type { MenuItem } from '../shared/pdf-ui'
import type { PanelRequest } from '../shared/panels/types'
import type { BridgeId } from './useBridge'

interface Wiring {
  pick: () => void
  askClose: () => void
  show: (id: BridgeId, opener: HTMLElement | null) => void
  showPanel: (p: PanelRequest, opener: HTMLElement | null) => void
  /** This form has instructions or notes, so the item names what is there. */
  hasNotes: boolean
}

/**
 * The ••• list. Pages, notes, You and Help open their panels. Fill my details, after Help,
 * is a temporary home until it moves into Fill.
 */
export function menuItems({ pick, askClose, show, showPanel, hasNotes }: Wiring): MenuItem[] {
  const bridge = (id: string, label: string, icon: MenuItem['icon'], to: BridgeId): MenuItem =>
    ({ id, label, icon, onPick: opener => show(to, opener) })
  return [
    { id: 'open', label: 'Open', icon: 'folder', onPick: pick },
    { id: 'close', label: 'Close PDF', icon: 'close', onPick: askClose },
    { id: 'pages', label: 'Pages', icon: 'pages', onPick: opener => showPanel({ id: 'pages' }, opener) },
    { id: 'notes', label: hasNotes ? 'Instructions and notes' : 'Add instructions', icon: 'file', onPick: opener => showPanel({ id: 'notes' }, opener) },
    { id: 'you', label: 'You · details & papers', icon: 'user', onPick: opener => showPanel({ id: 'you' }, opener) },
    { id: 'help', label: 'Help', icon: 'help', onPick: opener => showPanel({ id: 'help' }, opener) },
    bridge('fill-details', 'Fill my details', 'spark', 'detailsFill'),
  ]
}
