import { useEffect, useRef } from 'react'
import { AccessCodeStep } from '../../shared/AccessCodeStep'
import { useDoc } from '../../shared/DocContext'
import { focusBox } from '../../shared/focusBox'
import { usePanels } from '../../shared/panels/PanelContext'
import { AddInstructions } from './AddInstructions'
import type { Question } from './fillClient'
import { useFillSession } from './FillProvider'
import { focusLost, Interview } from './Interview'
import { SuggestionList } from './SuggestionList'

const NOTHING = 'Nothing to check right now. Press Fill to fill in this form.'

/** Each round's questions get their own name, so her drafts never carry over to a new round. */
const rounds = new WeakMap<Question[], string>()
let count = 0
const roundOf = (questions: Question[]) => {
  if (!rounds.has(questions)) rounds.set(questions, `round-${++count}`)
  return rounds.get(questions)!
}

/** This part's questions, one section of the form at a time. */
function Questions({ questions, busy }: { questions: Question[]; busy?: boolean }) {
  const fill = useFillSession()
  const pages = useDoc().state.doc?.pages
  const related = (q: Question) => fill.fields().filter(f => q.fields.includes(f.name))
  const showBox = (q: Question) => { const f = related(q)[0]; focusBox(f?.name, f && pages?.[f.page - 1]?.id) }
  const key = roundOf(questions)
  const { drafts, at } = fill.progress(key)
  return (
    <Interview key={key} questions={questions} fields={fill.fields()} busy={busy}
      drafts={drafts} at={at} onProgress={update => fill.updateProgress(key, update)}
      onFocusQuestion={showBox} onNext={fill.next} onDone={fill.finish}
      contextOf={q => related(q).map(f => f.label ?? f.name).join('; ')} />
  )
}

/** The access code step; once saved, Fill goes on where it stopped. */
function CodeStep() {
  const fill = useFillSession()
  return (
    <>
      <h3 className="ph-step-title">Access code</h3>
      <AccessCodeStep onDone={fill.codeSaved} onCancel={fill.codeCancelled} />
    </>
  )
}

/**
 * The Fill panel: the access code step when the AI needs one; else what Fill is doing, its questions,
 * and "Check these" for answers waiting on the paper. Closing it keeps the Fill going.
 */
export function FillPanel() {
  const { panel } = usePanels()
  const fill = useFillSession()
  const doc = useDoc().state.doc
  const box = useRef<HTMLDivElement>(null)
  const s = fill.state
  useEffect(() => () => focusBox(undefined, undefined), [])
  // The questions went away with the button she pressed: keep the keyboard in the panel, its heading still in view.
  useEffect(() => { if (s.step !== 'asking' && focusLost()) box.current?.focus({ preventScroll: true }) }, [s.step])
  if (panel?.id === 'fill' && panel.step === 'code') return <CodeStep />
  const waiting = !!doc && Object.values(doc.status).some(x => x.kind === 'review')
  return (
    <div className="ai-fill" ref={box} tabIndex={-1}>
      {s.step === 'working' && <p className="ai-status" role="status">{s.text}</p>}
      {s.step === 'asking' && <Questions questions={s.questions} busy={s.busy} />}
      <SuggestionList fields={fill.fields()} />
      {s.step === 'idle' && !waiting && <p className="ai-note">{NOTHING}</p>}
      <AddInstructions />
    </div>
  )
}
