import type { ReactNode } from 'react'
import { ActionDock } from '../shared/pdf-ui'
import { usePanels } from '../shared/panels/PanelContext'
import { useFillSession } from '../features/ai'

const focused = () => document.activeElement as HTMLElement | null

/**
 * Fill · Sign · Send, with the page counter (`pager`) to its left. Fill runs one Fill, reading "Filling…" while it
 * works; with questions waiting, it opens (or closes) the Fill panel instead. Sign and Send open (or close) their panels.
 */
export function Dock({ pager }: { pager?: ReactNode }) {
  const { toggle } = usePanels()
  const fill = useFillSession()
  const onFill = () => (fill.state.step === 'asking' ? toggle({ id: 'fill' }, focused()) : fill.start())
  return (
    <div className="ph-controls">
      {pager}
      <ActionDock onFill={onFill} busy={fill.busy} onSign={() => toggle({ id: 'sign' }, focused())}
        onSend={() => toggle({ id: 'send' }, focused())} />
    </div>
  )
}
