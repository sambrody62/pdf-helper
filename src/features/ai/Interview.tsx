import { useEffect, useRef, useState } from 'react'
import { EMPTY_DRAFT, isAnswered, toReplies, type Draft } from './drafts'
import type { Question } from './fillClient'
import { QuestionCard } from './QuestionCard'
import type { Reply } from './useAiFill'

interface Props {
  questions: Question[]
  busy?: boolean
  onNext: (replies: Reply[]) => void
  onDone: () => void
  onFocusQuestion: (q: Question) => void
  contextOf: (q: Question) => string
}

/** True when the focused button went away (it was removed or turned off), so the keyboard has no place. */
export const focusLost = () => !document.activeElement || document.activeElement === document.body

const left = (n: number) => `${n} ${n === 1 ? 'question' : 'questions'} left`

/** The AI's questions for facts the form needs. "Next" sends the answers back for another round. */
export function Interview({ questions, busy, onNext, onDone, onFocusQuestion, contextOf }: Props) {
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { if (focusLost()) heading.current?.focus() }, [])
  const open = questions.filter(q => !isAnswered(drafts[q.id])).length
  return (
    <section className="ai-interview" aria-label="Questions">
      <h3 ref={heading} tabIndex={-1}>A few questions</h3>
      <p className="ai-note">Answer what you can. The AI uses your answers to fill more boxes.</p>
      <p className="ai-status" role="status">{busy ? 'The AI is filling in more of your answers…' : left(open)}</p>
      {questions.map(q => (
        <QuestionCard key={q.id} question={q} draft={drafts[q.id] ?? EMPTY_DRAFT} context={contextOf(q)}
          onFocus={() => onFocusQuestion(q)} onChange={d => setDrafts(prev => ({ ...prev, [q.id]: d }))} />
      ))}
      <div className="ai-actions">
        <button type="button" disabled={busy} onClick={onDone}>That's all</button>
        <button type="button" className="primary" disabled={busy} onClick={() => onNext(toReplies(questions, drafts))}>Next</button>
      </div>
    </section>
  )
}
