import { ActionDock } from '../shared/pdf-ui'
import { usePanels } from '../shared/panels/PanelContext'
import { requestSave } from '../shared/saveRequest'
import type { BridgeId } from './useBridge'

const focused = () => document.activeElement as HTMLElement | null

/** Fill · Sign · Send. Sign opens (or closes) the Sign panel; Send asks the save host, as the old Save button did. */
export function Dock({ show }: { show: (id: BridgeId, opener: HTMLElement | null) => void }) {
  const { toggle } = usePanels()
  return (
    <div className="ph-controls">
      <ActionDock onFill={() => show('fill', focused())} onSign={() => toggle({ id: 'sign' }, focused())} onSend={requestSave} />
    </div>
  )
}
