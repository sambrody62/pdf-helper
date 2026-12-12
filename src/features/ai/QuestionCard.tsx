import { useId, useState } from 'react'
import { AiServiceError, research } from '../../shared/aiService'
import { DONT_KNOW, LATER, NOT_FOR_ME, type Draft } from './drafts'
import { loadDetails } from '../../shared/myDetails'
import type { Question } from './fillClient'
import { hideNumbers } from '../../shared/privateNumbers'

interface Props {
  question: Question
  draft: Draft
  onChange: (d: Draft) => void
  onFocus: () => void
  /** Words about the related boxes, sent with a look-up so it knows what is asked. */
  context: string
}

export const LOOKED_UP = 'Looked up online. It can be wrong — check it.'
const CANT_LOOK = "We couldn't look that up right now. Try again, or type the answer yourself."
const OUT_FOR_TODAY = 'The AI has done all it can for today. Type the answer yourself, or try again tomorrow.'

function Found({ draft, onChange }: Pick<Props, 'draft' | 'onChange'>) {
  const found = draft.found!
  return (
    <div className="ai-found">
      <p className="ai-found-answer" role="status">{found.answer}</p>
      {found.sources.length > 0 && (
        <ul className="ai-sources">
          {found.sources.map(s => <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer">{s.title || s.url}</a></li>)}
        </ul>
      )}
      <p className="ai-check">{LOOKED_UP}</p>
      <label className="ai-use">
        <input type="checkbox" checked={!!draft.useFound} onChange={e => onChange({ ...draft, useFound: e.target.checked, pick: e.target.checked ? undefined : draft.pick })} />
        <span>Use this answer</span>
      </label>
    </div>
  )
}

/**
 * When the help opens, the panel scrolls so the whole card shows (moving it up if needed),
 * then the help itself, so it is never cut off below the panel's edge.
 */
function showWhole(help: HTMLParagraphElement | null) {
  if (!help) return
  help.closest('fieldset')?.scrollIntoView?.({ block: 'nearest' })
  help.scrollIntoView?.({ block: 'nearest' })
}

/** A required choice: one big button per option. Tapping the picked one again clears it. */
function Choices({ choices, draft, onChange }: { choices: string[] } & Pick<Props, 'draft' | 'onChange'>) {
  return (
    <div className="ai-choices">
      {choices.map(c => {
        const on = draft.text === c && !draft.pick
        return (
          <button key={c} type="button" className="ai-choice" aria-pressed={on}
            onClick={() => onChange({ ...draft, text: on ? '' : c, pick: undefined })}>{c}</button>
        )
      })}
    </div>
  )
}

/** One question: an answer box (or big buttons for a choice), "I don't know", "I'll find it later", "Not for me", "What does this mean?" and, for public facts, "Look it up". */
export function QuestionCard({ question, draft, onChange, onFocus, context }: Props) {
  const helpId = useId()
  const [help, setHelp] = useState(false)
  const [looking, setLooking] = useState(false)
  const [lookError, setLookError] = useState('')
  const pick = (p: Draft['pick']) => onChange({ ...draft, pick: draft.pick === p ? undefined : p })
  const lookUp = async () => {
    setLooking(true)
    setLookError('')
    try {
      const d = loadDetails()
      // The search words hold only public details; the question itself may mention her own facts.
      const ask = { question: hideNumbers(question.search ?? question.text, d), context: hideNumbers(context, d) }
      onChange({ ...draft, found: await research(ask), useFound: false })
    } catch (e) {
      setLookError(e instanceof AiServiceError && e.code === 'cap' ? OUT_FOR_TODAY : CANT_LOOK)
    }
    setLooking(false)
  }
  return (
    <fieldset className="ai-group ai-question" onFocus={onFocus}>
      <legend>{question.text}</legend>
      {question.choices ? <Choices choices={question.choices} draft={draft} onChange={onChange} /> : (
        <input type="text" aria-label={`Answer: ${question.text}`} value={draft.text}
          onChange={e => onChange({ ...draft, text: e.target.value, pick: undefined })} />
      )}
      <div className="ai-question-buttons">
        {([DONT_KNOW, LATER, NOT_FOR_ME] as const).map(p => (
          <button key={p} type="button" aria-pressed={draft.pick === p} onClick={() => pick(p)}>{p}</button>
        ))}
        {question.help && (
          <button type="button" aria-expanded={help} aria-controls={helpId} onClick={() => setHelp(!help)}>What does this mean?</button>
        )}
        {question.researchable && (
          <button type="button" disabled={looking} onClick={() => void lookUp()}>{looking ? 'Looking…' : 'Look it up'}</button>
        )}
      </div>
      {help && <p id={helpId} ref={showWhole} className="ai-note">{question.help} <small>This is not legal advice.</small></p>}
      {lookError && <p className="ai-error" role="alert">{lookError}</p>}
      {draft.found && <Found draft={draft} onChange={onChange} />}
    </fieldset>
  )
}
