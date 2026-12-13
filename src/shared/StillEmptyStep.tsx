import { useId } from 'react'
import { useDoc } from './DocContext'
import { usePanels } from './panels/PanelContext'
import { Button } from './pdf-ui'
import { jumpTo, stillEmpty } from './StillEmpty'
import { useFormFields } from './useFormFields'
import type { AskedBox } from './types'
import './stillEmptyStep.css'

const title = (n: number) => (n === 1 ? '1 box is still empty.' : `${n} boxes are still empty.`)

interface Props {
  /** "save" says "Save anyway", "send" says "Send anyway". */
  way: 'save' | 'send'
  onAnyway: () => void
  onBack: () => void
  /** The anyway button waits (the file is still getting ready). */
  disabled?: boolean
}

/**
 * Inside the Send panel, before the form leaves: the boxes still empty (a suggestion she hasn't kept
 * counts), one row each. Tapping a row closes the panel and puts the cursor in that box.
 */
export function StillEmptyStep({ way, onAnyway, onBack, disabled = false }: Props) {
  const { state } = useDoc()
  const { close } = usePanels()
  const id = useId()
  const fields = useFormFields()
  const boxes = state.doc ? stillEmpty(state.doc, fields ?? []) : []
  const later = new Set(state.doc?.laterFields)
  const jump = (b: AskedBox) => { close(false); jumpTo(b) }

  return (
    <div className="ph-still-empty" role="group" aria-labelledby={id}>
      <h3 id={id}>{title(boxes.length)}</h3>
      <p>Tap one to fill it in. Or {way} it as it is.</p>
      <ul>
        {boxes.map(b => (
          <li key={b.name}>
            <Button tone="quiet" icon="right" onClick={() => jump(b)}>
              <span>{b.label}{b.check ? <small> · check suggestion</small> : later.has(b.name) && <small> · you said later</small>}</span>
            </Button>
          </li>
        ))}
      </ul>
      <div className="ph-panel-actions">
        <Button tone="primary" autoFocus disabled={disabled} onClick={onAnyway}>{way === 'save' ? 'Save anyway' : 'Send anyway'}</Button>
        <Button tone="quiet" onClick={onBack}>Back</Button>
      </div>
    </div>
  )
}
