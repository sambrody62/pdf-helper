import type { ReactNode } from 'react'
import { Button, PaperQuestion } from '../../shared/pdf-ui'
import { Meaning, NotKnowing, type Pick } from './questionParts'

interface Props {
  title: string
  /** "Part 1 of 3 · About you · 1 question", only when there is more than one part. */
  part?: string
  /** What the box asks for, in plain words. */
  help?: string
  /** A required box: "Not for me" is not offered. */
  required?: boolean
  onLeave: (pick: Pick) => void
  /** "That's all for now": ends this round of questions. Not on a check. */
  onStop?: () => void
  onClose: () => void
  /** The answer: choices, an answer box, Look it up, or a suggestion to check. */
  children: ReactNode
}

/**
 * One question or check beside its box: the title, the part line, the answer, "What does this mean?", and
 * "I don't know" / "I'll find it later" / "Not for me", and "That's all for now" on a question.
 */
export function QuestionCard({ title, part, help, required, onLeave, onStop, onClose, children }: Props) {
  return (
    <PaperQuestion title={title} onClose={onClose} actions={null}>
      {part && <p className="ph-ask-part">{part}</p>}
      {children}
      {help && <Meaning help={help} />}
      <NotKnowing required={required} onLeave={onLeave} />
      {onStop && <Button tone="quiet" className="ph-ask-stop" onClick={onStop}>{"That's all for now"}</Button>}
    </PaperQuestion>
  )
}
