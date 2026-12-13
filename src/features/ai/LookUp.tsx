import { useEffect, useRef, useState } from 'react'
import { AiServiceError, research } from '../../shared/aiService'
import { loadDetails } from '../../shared/myDetails'
import { Button, Icon } from '../../shared/pdf-ui'
import { hideNumbers } from '../../shared/privateNumbers'
import type { Draft as DraftState } from './drafts'
import type { Question } from './fillClient'
import { Draft } from './questionParts'

export const LOOKED_UP = 'Looked up online. It can be wrong — check it.'
const CANT_LOOK = "We couldn't look that up right now. Try again, or type the answer yourself."
const OUT_FOR_TODAY = 'The AI has done all it can for today. Type the answer yourself, or try again tomorrow.'

interface Props {
  question: Question
  draft: DraftState
  /** Words about the boxes asked about, sent with the look-up. */
  context: string
  keep: (d: DraftState) => void
  answer: (d: DraftState) => void
}

/** What a look-up found: the answer, its sources, and the warning that it can be wrong. */
function Found({ found }: { found: NonNullable<DraftState['found']> }) {
  return (
    <>
      <p className="ph-ask-suggestion" role="status">{found.answer}</p>
      {found.sources.length > 0 && (
        <ul className="ph-ask-sources">
          {found.sources.map(s => <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer">{s.title || s.url}</a></li>)}
        </ul>
      )}
      <p className="ph-ask-caution"><Icon name="spark" /> {LOOKED_UP}</p>
    </>
  )
}

/**
 * A public fact (a court's address): [Look it up] / [Type it]. A found answer shows with Use this / Change it.
 * The search holds only public words: private numbers are hidden even if the question names one.
 */
export function LookUp({ question, draft, context, keep, answer }: Props) {
  const [typing, setTyping] = useState(false)
  const [looking, setLooking] = useState(false)
  const [error, setError] = useState('')
  // Once she has answered and the card moved on, a late look-up result is dropped.
  const here = useRef(true)
  useEffect(() => { here.current = true; return () => { here.current = false } }, [])
  const lookUp = async () => {
    setLooking(true)
    setError('')
    try {
      const d = loadDetails()
      const found = await research({ question: hideNumbers(question.search ?? question.text, d), context: hideNumbers(context, d) })
      if (here.current) keep({ ...draft, found })
    } catch (e) {
      setError(e instanceof AiServiceError && e.code === 'cap' ? OUT_FOR_TODAY : CANT_LOOK)
    }
    setLooking(false)
  }
  if (typing) {
    return <Draft label={`Answer: ${question.text}`} value={draft.typing ?? ''} onDraft={t => keep({ ...draft, typing: t })}
      onSave={text => answer({ text })} onBack={() => setTyping(false)} />
  }
  const found = draft.found
  const changeIt = () => { keep({ ...draft, typing: found?.answer ?? '' }); setTyping(true) }
  return (
    <>
      {found && <Found found={found} />}
      {error && <p className="ai-error" role="alert">{error}</p>}
      <div className="ph-question__actions">
        {found ? <>
          <Button tone="primary" icon="check" onClick={() => answer({ text: '', found, useFound: true })}>Use this</Button>
          <Button tone="quiet" onClick={changeIt}>Change it</Button>
        </> : <>
          <Button tone="primary" icon="spark" disabled={looking} onClick={() => void lookUp()}>{looking ? 'Looking…' : 'Look it up'}</Button>
          <Button tone="quiet" onClick={() => setTyping(true)}>Type it</Button>
        </>}
      </div>
    </>
  )
}
