import { ActionDock } from '../shared/pdf-ui'
import { requestSave } from '../shared/saveRequest'
import type { BridgeId } from './useBridge'

const focused = () => document.activeElement as HTMLElement | null

/** Fill · Sign · Send. Send asks the save host, exactly as the old Save button did. */
export function Dock({ show }: { show: (id: BridgeId, opener: HTMLElement | null) => void }) {
  return (
    <div className="ph-controls">
      <ActionDock onFill={() => show('fill', focused())} onSign={() => show('sign', focused())} onSend={requestSave} />
    </div>
  )
}
