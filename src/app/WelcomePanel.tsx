import { usePanels } from '../shared/panels/PanelContext'
import { Button } from '../shared/pdf-ui'

/** First run: add a paper so her details fill in, or skip. */
export function WelcomePanel() {
  const { show, close } = usePanels()
  return (
    <>
      <p>Add a paper that shows your name and address, like a bill. Then they fill in by themselves.</p>
      <div className="ph-panel-actions ph-panel-actions--stack">
        <Button tone="primary" icon="upload" onClick={() => show({ id: 'you', step: 'addPaper' })}>Add a paper</Button>
        <Button tone="quiet" onClick={() => close()}>Skip</Button>
      </div>
    </>
  )
}
