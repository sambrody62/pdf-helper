import type { ReactNode } from 'react'
import { AiFillHost, DetailsFillHost, MyDetailsHost } from '../features/ai'
import { DocumentsHost } from '../features/documents'
import { EmailHost } from '../features/email'
import { SignDialogHost } from '../features/signatures'
import type { BridgeId } from './useBridge'

const HOSTS: Record<BridgeId, (p: { onClose: () => void }) => ReactNode> = {
  fill: AiFillHost,
  detailsFill: DetailsFillHost,
  myDetails: MyDetailsHost,
  documents: DocumentsHost,
  email: EmailHost,
  sign: SignDialogHost,
}

/** The one open old window, outside the menu so it outlives the menu item that opened it. */
export function BridgeHosts({ open, onClose }: { open: BridgeId | null; onClose: () => void }) {
  if (!open) return null
  const Host = HOSTS[open]
  return <Host key={open} onClose={onClose} />
}
