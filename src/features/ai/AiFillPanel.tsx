import { useEffect, useMemo, useRef } from 'react'
import { useDoc } from '../../shared/DocContext'
import type { DocAction } from '../../shared/docReducer'
import { focusBox } from '../../shared/focusBox'
import type { AskedBox, PageRef } from '../../shared/types'
import { AddInstructions } from './AddInstructions'
import type { AiField } from './describeFields'
import type { BoxMarks } from './drafts'
import type { Question } from './fillClient'
import { useFreeRows } from './freeRows'
import { focusLost, Interview } from './Interview'
import { putInActions } from './putIn'
import { SuggestionList } from './SuggestionList'
import { chosenValues, useAiFill } from './useAiFill'

interface Props { onClose: () => void; onNeedCode: () => void }

const NOTHING_YET = 'There is nothing to put in yet. Close this and type the answers yourself, or add facts under You in the ••• menu and try again.'

function Message({ text, onClose, onRetry }: { text: string; onClose: () => void; onRetry?: () => void }) {
  const action = useRef<HTMLButtonElement>(null)
  useEffect(() => { action.current?.focus() }, [])
  return (
    <>
      <p className="ai-status" role="status">{text}</p>
      <div className="ai-actions">
        <button type="button" ref={onRetry ? undefined : action} onClick={onClose}>Close</button>
        {onRetry && <button type="button" ref={action} className="primary" onClick={onRetry}>Try again</button>}
      </div>
    </>
  )
}

/** Each box named by the question that asked about it; a box's own label can be as little as "20". */
function questionLabels(questions: Question[]): Map<string, string> {
  const out = new Map<string, string>()
  for (const q of questions) {
    q.fields.forEach((name, i) => out.set(name, q.fields.length > 1 ? `${q.text} (box ${i + 1} of ${q.fields.length})` : q.text))
  }
  return out
}

/** Remember the boxes she was asked about (with words and page), so Save and Email can say which are still empty. */
function rememberBoxes(marks: BoxMarks, questions: Question[], fields: AiField[], pages: PageRef[]): DocAction[] {
  const { asked, later, settled } = marks
  const byName = new Map(fields.map(f => [f.name, f]))
  const labels = questionLabels(questions)
  const boxes = asked.flatMap((name): AskedBox[] => {
    const f = byName.get(name)
    const pageId = f && pages[f.page - 1]?.id
    return f ? [{ name, label: labels.get(name) ?? f.label ?? name, ...(pageId ? { pageId } : {}) }] : []
  })
  return [{ type: 'markAsked', boxes }, { type: 'clearLater', names: settled }, { type: 'markLater', names: later }]
}

/** Reads the form, asks the AI, shows its answers and questions, then puts the ticked answers in. */
export function AiFillPanel({ onClose, onNeedCode }: Props) {
  const { state: doc, dispatch, pdf } = useDoc()
  const pages = doc.doc?.pages
  const sources = useMemo(() => [...new Set((pages ?? []).map(p => p.source))], [pages])
  const bytes = doc.doc?.bytes ?? null
  const { state, run, next, finish, setRows, fields } = useAiFill(pdf, sources, bytes)
  const rows = useFreeRows(state.step === 'review' ? state.rows : [])
  useEffect(() => { void run() }, [run])
  useEffect(() => { if (state.step === 'code') onNeedCode() }, [state.step, onNeedCode])
  useEffect(() => () => focusBox(undefined, undefined), [])
  const note = useRef<HTMLParagraphElement>(null)
  const asking = state.step === 'review' && state.questions.length > 0
  useEffect(() => { if (!asking && focusLost()) note.current?.focus() }, [asking, state])

  if (state.step === 'working' || state.step === 'code') {
    return <p className="ai-status" role="status">{state.step === 'working' ? state.text : ''}</p>
  }
  const instructions = <AddInstructions formBytes={bytes} onClose={onClose}
    hasProgress={state.step === 'review' && (state.rows.length > 0 || state.questions.length > 0)} />
  if (state.step === 'message') return <>{instructions}<Message text={state.text} onClose={onClose} onRetry={state.canRetry ? () => void run() : undefined} /></>
  if (!rows.length && !state.questions.length && !state.busy) return <>{instructions}<Message text={state.error ?? NOTHING_YET} onClose={onClose} /></>
  const related = (q: Question) => fields().filter(f => q.fields.includes(f.name))
  const showBox = (q: Question) => { const f = related(q)[0]; focusBox(f?.name, f && pages?.[f.page - 1]?.id) }
  const remember = (marks: BoxMarks) => rememberBoxes(marks, state.questions, fields(), pages ?? []).forEach(dispatch)
  const putIn = () => { putInActions(rows, chosenValues(rows)).forEach(dispatch); onClose() }
  return (
    <>
      {instructions}
      {rows.length > 0 && (
        <>
          <p ref={note} tabIndex={-1} className="ai-note">Check the answers. Untick any you don't want, or change them.</p>
          <SuggestionList rows={rows} onChange={setRows} />
        </>
      )}
      {state.error && <p className="ai-error" role="alert">{state.error}</p>}
      {state.questions.length > 0 && (
        <Interview key={state.questions.map(q => q.text).join('\n')} questions={state.questions} fields={fields()}
          busy={state.busy} onFocusQuestion={showBox}
          onNext={(r, marks) => { remember(marks); void next(r, marks.later) }}
          onDone={marks => { remember(marks); finish() }}
          contextOf={q => related(q).map(f => f.label ?? f.name).join('; ')} />
      )}
      <div className="ai-actions">
        <button type="button" onClick={onClose}>Cancel</button>
        <button type="button" className="primary" disabled={!rows.some(r => r.use)} onClick={putIn}>Put these in</button>
      </div>
    </>
  )
}
