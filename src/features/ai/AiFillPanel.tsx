import { useEffect, useMemo } from 'react'
import { useDoc } from '../../shared/DocContext'
import type { Question } from './fillClient'
import { focusBox } from './focusBox'
import { Interview } from './Interview'
import { SuggestionList } from './SuggestionList'
import { chosenValues, useAiFill } from './useAiFill'

interface Props { onClose: () => void; onNeedCode: () => void }

function Message({ text, onClose, onRetry }: { text: string; onClose: () => void; onRetry?: () => void }) {
  return (
    <>
      <p className="ai-status" role="status">{text}</p>
      <div className="ai-actions">
        <button type="button" onClick={onClose}>Close</button>
        {onRetry && <button type="button" className="primary" onClick={onRetry}>Try again</button>}
      </div>
    </>
  )
}

/** Reads the form, asks the AI, shows its answers and questions, then puts the ticked answers in. */
export function AiFillPanel({ onClose, onNeedCode }: Props) {
  const { state: doc, dispatch, pdf } = useDoc()
  const pages = doc.doc?.pages
  const sources = useMemo(() => [...new Set((pages ?? []).map(p => p.source))], [pages])
  const { state, run, next, finish, setRows, fields } = useAiFill(pdf, sources)

  useEffect(() => { void run() }, [run])
  useEffect(() => { if (state.step === 'code') onNeedCode() }, [state.step, onNeedCode])
  useEffect(() => () => focusBox(undefined, undefined), [])

  if (state.step === 'working' || state.step === 'code') {
    return <p className="ai-status" role="status">{state.step === 'working' ? state.text : ''}</p>
  }
  if (state.step === 'message') return <Message text={state.text} onClose={onClose} onRetry={state.canRetry ? () => void run() : undefined} />
  const related = (q: Question) => fields().filter(f => q.fields.includes(f.name))
  const showBox = (q: Question) => {
    const f = related(q)[0]
    focusBox(f?.name, f && pages?.[f.page - 1]?.id)
  }
  const putIn = () => {
    dispatch({ type: 'setFields', values: chosenValues(state.rows) })
    onClose()
  }
  return (
    <>
      {state.rows.length > 0 && (
        <>
          <p className="ai-note">Check the answers. Untick any you don't want, or change them.</p>
          <SuggestionList rows={state.rows} onChange={setRows} />
        </>
      )}
      {state.error && <p className="ai-error" role="alert">{state.error}</p>}
      {state.questions.length > 0 && (
        <Interview key={state.questions.map(q => q.text).join('\n')} questions={state.questions} busy={state.busy}
          onNext={r => void next(r)} onDone={finish} onFocusQuestion={showBox}
          contextOf={q => related(q).map(f => f.label ?? f.name).join('; ')} />
      )}
      <div className="ai-actions">
        <button type="button" onClick={onClose}>Cancel</button>
        <button type="button" className="primary" disabled={!state.rows.some(r => r.use)} onClick={putIn}>Put these in</button>
      </div>
    </>
  )
}
