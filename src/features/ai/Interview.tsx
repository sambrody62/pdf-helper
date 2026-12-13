import { useEffect, useMemo, useRef } from 'react'
import type { AiField } from './describeFields'
import { EMPTY_DRAFT, boxMarks, isAnswered, toReplies, type BoxMarks, type Draft, type ProgressUpdate } from './drafts'
import type { Question } from './fillClient'
import { QuestionCard } from './QuestionCard'
import { toParts } from './sections'
import type { Reply } from './aiSession'

interface Props {
  questions: Question[]
  /** The form's boxes, for each question's section and place on the form. */
  fields: AiField[]
  busy?: boolean
  /** Her drafts and the part on screen, kept outside so they survive the panel closing. */
  drafts: Record<string, Draft>
  at: number
  onProgress: (update: ProgressUpdate) => void
  onNext: (replies: Reply[], marks: BoxMarks) => void
  onDone: (marks: BoxMarks) => void
  onFocusQuestion: (q: Question) => void
  contextOf: (q: Question) => string
}

/** True when the focused button went away (it was removed or turned off), so the keyboard has no place. */
export const focusLost = () => !document.activeElement || document.activeElement === document.body

/** She is typing somewhere (a box on the paper): new questions don't take the keyboard from her. */
const typing = () => !!document.activeElement?.matches('input, textarea, select, [contenteditable="true"]')

const count = (n: number) => `${n} ${n === 1 ? 'question' : 'questions'}`

/**
 * The AI's questions for facts the form needs, one section of the form at a time.
 * "Next" goes to the next part; after the last, it sends the answers back for another round.
 */
export function Interview({ questions, fields, busy, drafts, at, onProgress, onNext, onDone, onFocusQuestion, contextOf }: Props) {
  const setAt = (n: number) => onProgress(p => ({ ...p, at: n }))
  const parts = useMemo(() => toParts(questions, fields), [questions, fields])
  const heading = useRef<HTMLHeadingElement>(null)
  const cards = useRef<HTMLDivElement>(null)
  useEffect(() => { if (!typing()) heading.current?.focus() }, [])
  useEffect(() => { if (at > 0) cards.current?.querySelector<HTMLElement>('input, .ai-choice')?.focus() }, [at])
  const part = parts[at] ?? { questions: [] }
  const open = questions.filter(q => !isAnswered(drafts[q.id])).length
  const seenSoFar = parts.slice(0, at + 1).flatMap(p => p.questions)
  const next = () => (at < parts.length - 1 ? setAt(at + 1) : onNext(toReplies(questions, drafts), boxMarks(questions, drafts)))
  return (
    <section className="ai-interview" aria-label="Questions">
      <h3 ref={heading} tabIndex={-1}>A few questions</h3>
      <p className="ai-note">Answer what you can. The AI uses your answers to fill more boxes.</p>
      {at > 0 && <p className="ai-done">Part {at} done</p>}
      <p className="ai-status" role="status">
        {busy ? 'The AI is filling in more of your answers…'
          : parts.length > 1 ? `Part ${at + 1} of ${parts.length} · ${count(part.questions.length)}` : `${count(open)} left`}
      </p>
      {part.title && <h4 className="ai-part">{part.title}</h4>}
      <div ref={cards}>
        {part.questions.map(q => (
          <QuestionCard key={q.id} question={q} draft={drafts[q.id] ?? EMPTY_DRAFT} context={contextOf(q)}
            onFocus={() => onFocusQuestion(q)} onChange={d => onProgress(p => ({ ...p, drafts: { ...p.drafts, [q.id]: d } }))} />
        ))}
      </div>
      <div className="ai-actions">
        <button type="button" disabled={busy} onClick={() => onDone(boxMarks(seenSoFar, drafts))}>That's all</button>
        <button type="button" className="primary" disabled={busy} onClick={next}>Next</button>
      </div>
    </section>
  )
}
