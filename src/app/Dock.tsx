import { ActionDock } from '../shared/pdf-ui'
import { usePanels } from '../shared/panels/PanelContext'
import type { BridgeId } from './useBridge'

const focused = () => document.activeElement as HTMLElement | null

/** Fill · Sign · Send. Sign and Send open (or close) their panels. */
export function Dock({ show }: { show: (id: BridgeId, opener: HTMLElement | null) => void }) {
  const { toggle } = usePanels()
  return (
    <div className="ph-controls">
      <ActionDock onFill={() => show('fill', focused())} onSign={() => toggle({ id: 'sign' }, focused())}
        onSend={() => toggle({ id: 'send' }, focused())} />
    </div>
  )
}
