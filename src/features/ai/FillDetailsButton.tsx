import { useCallback, useEffect, useMemo, useState } from 'react'
import { useDoc } from '../../shared/DocContext'
import type { FieldValues } from '../../shared/types'
import { AiDialog } from './AiDialog'
import { DetailsForm } from './DetailsForm'
import { SuggestionList } from './SuggestionList'
import { useDetailsFill } from './useDetailsFill'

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
  const { state: doc, dispatch, pdf } = useDoc()
  const pages = doc.doc?.pages
  const sources = useMemo(() => [...new Set((pages ?? []).map(p => p.source))], [pages])
  const { state, run, setRows } = useDetailsFill(pdf, sources)

  useEffect(() => { void run() }, [run])

  if (editing) return <DetailsForm onClose={onClose} onSaved={() => { setEditing(false); void run() }} />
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
  const putIn = () => {
    const values: FieldValues = {}
    for (const r of state.rows) if (r.use) values[r.field.name] = r.value
    dispatch({ type: 'setFields', values })
    onClose()
  }
  return (
    <>
      <p className="ai-note">We filled these from My details. Check them. Untick any you don't want, or change them.</p>
      <Note show={state.twoPeople} />
      <SuggestionList rows={state.rows} onChange={setRows} />
      <div className="ai-actions">
        <button type="button" onClick={onClose}>Cancel</button>
        <button type="button" className="primary" disabled={!state.rows.some(r => r.use)} onClick={putIn}>Put these in</button>
      </div>
    </>
  )
}

/** "Fill my details": fills boxes from her saved details. No AI, works offline. Always shown. */
export function FillDetailsButton() {
  const [open, setOpen] = useState(false)
  // While she edits her details inside this window, its heading says so.
  const [editing, setEditing] = useState(false)
  const close = useCallback(() => { setOpen(false); setEditing(false) }, [])
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>Fill my details</button>
      {open && (
        <AiDialog title={editing ? 'My details' : 'Fill my details'} onClose={close}>
          <FillDetailsPanel onClose={close} editing={editing} setEditing={setEditing} />
        </AiDialog>
      )}
    </>
  )
}
