import { useCallback, useEffect, useMemo, useState } from 'react'
import { useDoc } from '../../shared/DocContext'
import type { FieldValues } from '../../shared/types'
import { AiDialog } from './AiDialog'
import { DetailsForm } from './DetailsForm'
import { putInActions } from './putIn'
import { SuggestionList } from './SuggestionList'
import { useDetailsFill } from './useDetailsFill'
import { useFreeRows } from './freeRows'
import type { Suggestion } from './useAiFill'

const NUMBERS_LIVE_IN_YOU = 'Your SSN, EIN and license number go under You → Private numbers in the ••• menu.'
const ALREADY = 'Your details are already in this form.'
const TWO_PEOPLE = 'Some boxes could be for you or for someone else, so we left them empty.'

function Note({ show }: { show?: boolean }) {
  return show ? <p className="ai-note">{TWO_PEOPLE}</p> : null
}

interface PanelProps {
  onClose: () => void
  editing: boolean
  setEditing: (editing: boolean) => void
}

function FillDetailsPanel({ onClose, editing, setEditing }: PanelProps) {
  const { state: doc, pdf } = useDoc()
  const pages = doc.doc?.pages
  const sources = useMemo(() => [...new Set((pages ?? []).map(p => p.source))], [pages])
  const { state, run, setRows } = useDetailsFill(pdf, sources)

  useEffect(() => { void run() }, [run])

  if (editing) {
    return (
      <>
        <p className="ai-note">{NUMBERS_LIVE_IN_YOU}</p>
        <DetailsForm onClose={onClose} onSaved={() => { setEditing(false); void run() }} />
      </>
    )
  }
  if (state.step === 'working') return <p className="ai-status" role="status">Looking for boxes for your details…</p>
  if (state.step === 'empty' || state.step === 'message') {
    return (
      <>
        <p className="ai-status" role="status">{state.step === 'empty' ? "You haven't saved your details yet." : state.text}</p>
        {state.step === 'message' && <Note show={state.twoPeople} />}
        <div className="ai-actions">
          <button type="button" onClick={onClose}>Close</button>
          {state.step === 'message' && state.canRetry && <button type="button" onClick={() => void run()}>Try again</button>}
          <button type="button" className="primary" onClick={() => setEditing(true)}>Open My details</button>
        </div>
      </>
    )
  }
  return <DetailsReview rows={state.rows} twoPeople={state.twoPeople} setRows={setRows} onClose={onClose} />
}

interface ReviewProps { rows: Suggestion[]; twoPeople: boolean; setRows: (rows: Suggestion[]) => void; onClose: () => void }

/** Her details for the boxes still free, each with a tick box, then "Put these in". */
function DetailsReview({ rows: all, twoPeople, setRows, onClose }: ReviewProps) {
  const { dispatch } = useDoc()
  const rows = useFreeRows(all)
  if (!rows.length) {
    return (
      <>
        <p className="ai-status" role="status">{ALREADY}</p>
        <div className="ai-actions"><button type="button" onClick={onClose}>Close</button></div>
      </>
    )
  }
  const putIn = () => {
    const values: FieldValues = {}
    for (const r of rows) if (r.use) values[r.field.name] = r.value
    putInActions(rows, values).forEach(dispatch)
    onClose()
  }
  return (
    <>
      <p className="ai-note">We filled these from My details. Check them. Untick any you don't want, or change them.</p>
      <Note show={twoPeople} />
      <SuggestionList rows={rows} onChange={setRows} />
      <div className="ai-actions">
        <button type="button" onClick={onClose}>Cancel</button>
        <button type="button" className="primary" disabled={!rows.some(r => r.use)} onClick={putIn}>Put these in</button>
      </div>
    </>
  )
}

/** The "Fill my details" window without a button: fills boxes from her saved details. No AI, works offline. */
export function DetailsFillHost({ onClose }: { onClose: () => void }) {
  // While she edits her details inside this window, its heading says so.
  const [editing, setEditing] = useState(false)
  return (
    <AiDialog title={editing ? 'My details' : 'Fill my details'} onClose={onClose}>
      <FillDetailsPanel onClose={onClose} editing={editing} setEditing={setEditing} />
    </AiDialog>
  )
}

/** "Fill my details" button plus its window. */
export function FillDetailsButton() {
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>Fill my details</button>
      {open && <DetailsFillHost onClose={close} />}
    </>
  )
}
