import { useDoc } from '../../shared/DocContext'
import { sourceLine } from '../../shared/fieldStatus'
import { useFlow } from './FillProvider'
import type { Question } from './fillClient'
import { LookUp } from './LookUp'
import { QuestionCard } from './QuestionCard'
import { CheckAnswer, Choices, Draft } from './questionParts'
import { BoxQuestion } from './QuestionModes'

const CHECK_LINE = 'We weren’t sure. Is this right?'

/** A suggestion Fill wasn't sure of, merged into the question card: Use this / Change it. */
function CheckCard({ name }: { name: string }) {
  const flow = useFlow()
  const pending = useDoc().state.doc?.status[name]
  if (pending?.kind !== 'review') return null
  const label = flow.labelOf(name)
  return (
    <QuestionCard title={label} part={CHECK_LINE} onLeave={pick => flow.leaveCheck(name, pick)} onClose={() => flow.questions.close()}>
      <CheckAnswer label={label} value={flow.shownOf(name, pending.value)} source={sourceLine(pending.source)}
        onUse={() => flow.accept(name)} onChangeIt={() => flow.changeIt(name)} />
    </QuestionCard>
  )
}

/** The answer for an AI question: big choice buttons, Look it up, or an answer box with Save. */
function Answer({ question }: { question: Question }) {
  const flow = useFlow()
  const draft = flow.draftOf(question)
  const keep = (d: typeof draft) => flow.keep(question, d)
  const answer = (d: typeof draft) => flow.answer(question, d)
  if (question.choices) return <Choices choices={question.choices} onChoose={text => answer({ text })} />
  if (question.researchable) return <LookUp question={question} draft={draft} context={flow.contextOf(question)} keep={keep} answer={answer} />
  return <Draft label={`Answer: ${question.text}`} value={draft.typing ?? ''} onDraft={t => keep({ ...draft, typing: t })} onSave={text => answer({ text })} />
}

/** The open question or check, as one card. The app places it beside its box. */
export function ActiveQuestion() {
  const flow = useFlow()
  const item = flow.item
  if (!item) return null
  if (item.kind === 'check') return <CheckCard key={`check-${item.name}`} name={item.name} />
  if (item.kind !== 'ask') return <BoxQuestion key={`${item.kind}-${item.name}`} item={item} />
  const q = item.question
  return (
    <QuestionCard key={q.id} title={q.text} part={item.line} help={q.help || undefined} required={!!q.choices}
      onLeave={pick => flow.answer(q, { text: '', pick })} onStop={flow.stop} onClose={() => flow.questions.close()}>
      <Answer question={q} />
    </QuestionCard>
  )
}
