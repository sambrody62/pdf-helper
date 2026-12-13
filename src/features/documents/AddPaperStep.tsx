import { Button } from '../../shared/pdf-ui'
import { AddDocument } from './AddDocument'
import type { Change, OnMessage } from './types'

interface Props { change: Change; onMessage: OnMessage; onBack: () => void }

/** You → Add a paper: pick a PDF or take a picture. A good add goes back to the list, where she reads it. */
export function AddPaperStep({ change, onMessage, onBack }: Props) {
  return (
    <div className="you-add">
      <p>Add a PDF or a photo of a paper, like a bill or a letter from the court. Then tap “Read this document”.</p>
      <AddDocument change={change} onMessage={onMessage} onAdded={onBack} />
      <p className="ph-fine">
        The AI reads your papers once and makes a list of facts. Check the list. When you fill a form, the AI gets
        the list and a few short parts of your papers that fit the form.
      </p>
      <p className="ph-fine">
        Your papers stay on this computer. Reading a paper sends its words or pictures to the AI one time.
        Social Security numbers typed in a paper are hidden first. Photos are sent just as they look, so cover any
        private numbers before you take a picture.
      </p>
      <div className="ph-panel-actions"><Button tone="quiet" icon="left" onClick={onBack}>Back</Button></div>
    </div>
  )
}
