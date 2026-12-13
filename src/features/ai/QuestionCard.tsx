import type { ReactNode } from 'react'
import { PaperQuestion } from '../../shared/pdf-ui'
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
  onClose: () => void
  /** The answer: choices, an answer box, Look it up, or a suggestion to check. */
  children: ReactNode
}

/**
 * One question or check beside its box: the title, the part line, the answer, "What does this mean?", and
 * "I don't know" / "I'll find it later" / "Not for me".
 */
export function QuestionCard({ title, part, help, required, onLeave, onClose, children }: Props) {
  return (
    <PaperQuestion title={title} onClose={onClose} actions={null}>
      {part && <p className="ph-ask-part">{part}</p>}
      {children}
      {help && <Meaning help={help} />}
      <NotKnowing required={required} onLeave={onLeave} />
    </PaperQuestion>
  )
}
