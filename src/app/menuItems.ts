import type { DragEvent } from 'react'
import type { MenuItem } from '../shared/pdf-ui'
import { DATE_DRAG_TYPE } from '../shared/dateTool'
import type { Tool } from '../shared/types'
import type { BridgeId } from './useBridge'

interface Wiring {
  pick: () => void
  askClose: () => void
  show: (id: BridgeId, opener: HTMLElement | null) => void
  setTool: (tool: Tool) => void
}

const startDateDrag = (e: DragEvent<HTMLButtonElement>) => {
  e.dataTransfer.setData(DATE_DRAG_TYPE, 'today')
  e.dataTransfer.effectAllowed = 'copy'
}

/**
 * The ••• list for Stage 1a. Items after Close PDF are temporary homes for
 * tools that move into panels or the paper in later stages.
 */
export function menuItems({ pick, askClose, show, setTool }: Wiring): MenuItem[] {
  const bridge = (id: string, label: string, icon: MenuItem['icon'], to: BridgeId): MenuItem =>
    ({ id, label, icon, onPick: opener => show(to, opener) })
  return [
    { id: 'open', label: 'Open', icon: 'folder', onPick: pick },
    { id: 'close', label: 'Close PDF', icon: 'close', onPick: askClose },
    bridge('fill-details', 'Fill my details', 'spark', 'detailsFill'),
    bridge('my-details', 'My details', 'user', 'myDetails'),
    bridge('documents', 'My documents', 'file', 'documents'),
    bridge('email', 'Email', 'mail', 'email'),
    { id: 'text', label: 'Add text', icon: 'type', onPick: () => setTool({ kind: 'text' }) },
    { id: 'check', label: 'Add a checkmark', icon: 'check', onPick: () => setTool({ kind: 'check' }) },
    { id: 'date', label: "Add today's date", icon: 'calendar', onPick: () => setTool({ kind: 'date' }), onDragStart: startDateDrag },
  ]
}
