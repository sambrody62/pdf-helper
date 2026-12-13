import type { ReactNode } from 'react'
import { ActionDock } from '../shared/pdf-ui'
import { usePanels } from '../shared/panels/PanelContext'
import type { BridgeId } from './useBridge'

const focused = () => document.activeElement as HTMLElement | null

/** Fill · Sign · Send, with the page counter (`pager`) to its left. Sign and Send open (or close) their panels. */
export function Dock({ show, pager }: { show: (id: BridgeId, opener: HTMLElement | null) => void; pager?: ReactNode }) {
  const { toggle } = usePanels()
  return (
    <div className="ph-controls">
      {pager}
      <ActionDock onFill={() => show('fill', focused())} onSign={() => toggle({ id: 'sign' }, focused())}
        onSend={() => toggle({ id: 'send' }, focused())} />
    </div>
  )
}
