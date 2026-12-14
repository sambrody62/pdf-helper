import { useId } from 'react'
import { useDoc } from '../shared/DocContext'
import { usePanels } from '../shared/panels/PanelContext'
import type { Leaving } from '../shared/panels/types'
import { Button } from '../shared/pdf-ui'
import { useFileActions } from '../features/viewer'

const WORDS: Record<Leaving, { title: string; go: string }> = {
  open: { title: 'Open a new PDF?', go: 'Open anyway' },
  photo: { title: 'Take a new picture?', go: 'Go on anyway' },
  close: { title: 'Close this PDF?', go: 'Close anyway' },
}

/** Inside the Send panel: "your changes will be lost". Focus starts on the safe choice. */
export function UnsavedStep({ leaving }: { leaving: Leaving }) {
  const { state } = useDoc()
  const { show, close } = usePanels()
  const { goAnyway } = useFileActions()
  const id = useId()
  const words = WORDS[leaving]

  function anyway() {
    // Closing the PDF moves focus to "Open a PDF" itself.
    close(leaving === 'open')
    goAnyway()
  }

  return (
    <div role="group" aria-labelledby={id}>
      <h3 id={id} className="ph-step-title">{words.title}</h3>
      <p>Your changes to {state.doc?.name} will be lost unless you save first.</p>
      <div className="ph-panel-actions ph-panel-actions--stack">
        <Button tone="primary" icon="download" onClick={() => show({ id: 'send' })}>Save first</Button>
        <Button onClick={anyway}>{words.go}</Button>
        <Button tone="quiet" autoFocus onClick={() => close()}>Keep working</Button>
      </div>
    </div>
  )
}
