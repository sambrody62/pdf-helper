import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { PHONE } from '../../shared/anchor/place'
import { Button, Icon } from '../../shared/pdf-ui'
import { DONT_KNOW, LATER, NOT_FOR_ME, type Draft as DraftState } from './drafts'

export type Pick = NonNullable<DraftState['pick']>

const lessMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** The answer box in the card, with Save (off until she types something). Enter saves too. */
export function Draft({ label, value, onDraft, onSave, onBack }: {
  label: string; value: string; onDraft: (text: string) => void; onSave: (text: string) => void; onBack?: () => void
}) {
  const submit = (e: FormEvent) => { e.preventDefault(); if (value.trim()) onSave(value.trim()) }
  return (
    <form className="ph-ask-draft" onSubmit={submit}>
      <input className="ph-input" aria-label={label} value={value} onChange={e => onDraft(e.target.value)} />
      <div className="ph-question__actions">
        <Button type="submit" tone="primary" disabled={!value.trim()}>Save</Button>
        {onBack && <Button tone="quiet" onClick={onBack}>Back</Button>}
      </div>
    </form>
  )
}

/** A required choice: one big button per option. Four or more go in two columns when the card is wide. */
export function Choices({ choices, onChoose }: { choices: string[]; onChoose: (choice: string) => void }) {
  return (
    <div className="ph-ask-choices" data-many={choices.length >= 4 || undefined}>
      {choices.map(c => <Button key={c} className="ph-ask-choice" onClick={() => onChoose(c)}>{c}</Button>)}
    </div>
  )
}

/** A suggestion Fill wasn't sure of: the words, where they came from, Use this / Change it. */
export function CheckAnswer({ label, value, source, onUse, onChangeIt }: {
  label: string; value: string; source: string; onUse: () => void; onChangeIt: () => void
}) {
  return (
    <>
      <p className="ph-ask-suggestion">{value}</p>
      <div className="ph-ask-source"><Icon name="file" /> {source}</div>
      <div className="ph-question__actions">
        <Button tone="primary" icon="check" aria-label={`Use this: ${label}`} onClick={onUse}>Use this</Button>
        <Button tone="quiet" aria-label={`Change it: ${label}`} onClick={onChangeIt}>Change it</Button>
      </div>
    </>
  )
}

const GAP = 8

/**
 * On a phone, after help grows the card, scrolls the desk so the card ends above the live message and the dock,
 * never pushing its top out of view.
 */
function clearBelow(card: Element) {
  const desk = card.closest<HTMLElement>('.ph-desk')
  if (!desk) return
  const covers = [...document.querySelectorAll('.ph-message, .ph-controls')].map(e => e.getBoundingClientRect().top)
  const limit = Math.min(window.innerHeight, ...covers) - GAP
  const c = card.getBoundingClientRect()
  const by = Math.min(c.bottom - limit, c.top - desk.getBoundingClientRect().top - GAP)
  if (by > 0) desk.scrollBy?.({ top: by, behavior: lessMotion() ? 'auto' : 'smooth' })
}

/** Plain help, never advice. Opening it on a phone scrolls the whole card clear of the message and dock. */
export function Meaning({ help }: { help: string }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const card = root.current?.closest('.ph-ask')
    if (open && card && window.innerWidth <= PHONE) clearBelow(card)
  }, [open])
  return (
    <div className="ph-ask-meaning" ref={root}>
      <Button tone="quiet" icon="help" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>What does this mean?</Button>
      {open && (
        <div className="ph-ask-meaning__body" id={id} role="region" aria-label="What does this mean?">
          <p>{help}</p>
          <p className="ph-ask-fine">This tells what the words mean. It is not legal advice.</p>
        </div>
      )}
    </div>
  )
}

/** Not knowing is fine: each question can be left, and Send lists what is still empty. A signature or date only waits. */
export function NotKnowing({ required, simple, onLeave }: { required?: boolean; simple?: boolean; onLeave: (pick: Pick) => void }) {
  if (simple) return <div className="ph-ask-unsure"><Button tone="quiet" onClick={() => onLeave(LATER)}>Do it later</Button></div>
  return (
    <div className="ph-ask-unsure" role="group" aria-label="If you don’t know">
      <Button tone="quiet" onClick={() => onLeave(DONT_KNOW)}>{DONT_KNOW}</Button>
      <Button tone="quiet" onClick={() => onLeave(LATER)}>{LATER}</Button>
      {!required && <Button tone="quiet" onClick={() => onLeave(NOT_FOR_ME)}>{NOT_FOR_ME}</Button>}
    </div>
  )
}
