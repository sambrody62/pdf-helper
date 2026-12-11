import { useCallback, useEffect, useMemo, useState } from 'react'
import { useDoc } from '../../shared/DocContext'
import type { FieldValues } from '../../shared/types'
import { AiDialog } from './AiDialog'
import { SuggestionList } from './SuggestionList'
import { useAiFill } from './useAiFill'
import { useHelperOnline } from './useHelperOnline'

function AiFillPanel({ onClose }: { onClose: () => void }) {
  const { state: doc, dispatch, pdf } = useDoc()
  const pages = doc.doc?.pages
  const sources = useMemo(() => [...new Set((pages ?? []).map(p => p.source))], [pages])
  const { state, run, setRows } = useAiFill(pdf, sources)

  useEffect(() => { void run() }, [run])

  const putIn = () => {
    if (state.step !== 'review') return
    const values: FieldValues = {}
    for (const r of state.rows) if (r.use) values[r.field.name] = r.value
    dispatch({ type: 'setFields', values })
    onClose()
  }

  if (state.step === 'working') {
    return <p className="ai-status" role="status">{state.text}</p>
  }
  if (state.step === 'message') {
    return (
      <>
        <p className="ai-status" role="status">{state.text}</p>
        <div className="ai-actions">
          <button type="button" onClick={onClose}>Close</button>
          {state.canRetry && <button type="button" className="primary" onClick={() => void run()}>Try again</button>}
        </div>
      </>
    )
  }
  const count = state.rows.filter(r => r.use).length
  return (
    <>
      <p className="ai-note">Check the answers. Untick any you don't want, or change them.</p>
      <SuggestionList rows={state.rows} onChange={setRows} />
      <div className="ai-actions">
        <button type="button" onClick={onClose}>Cancel</button>
        <button type="button" className="primary" disabled={count === 0} onClick={putIn}>Put these in</button>
      </div>
    </>
  )
}

/** "Fill with AI". Only shows while the local helper is running. */
export function AiFillButton() {
  const online = useHelperOnline()
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  if (!online && !open) return null
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>Fill with AI</button>
      {open && (
        <AiDialog title="Fill with AI" onClose={close}>
          <AiFillPanel onClose={close} />
        </AiDialog>
      )}
    </>
  )
}
