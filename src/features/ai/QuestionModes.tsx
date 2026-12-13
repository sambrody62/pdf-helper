import { useState, type FormEvent } from 'react'
import { todayText } from '../../shared/dateTool'
import { Button, Icon } from '../../shared/pdf-ui'
import type { TaxIdKind } from '../../shared/privateDigits'
import { plainLabel, type BoxItem } from './boxQuestions'
import { LATER } from './drafts'
import { useFlow } from './FillProvider'
import { QuestionCard } from './QuestionCard'
import { Choices, Draft } from './questionParts'

type Of<K extends BoxItem['kind']> = Extract<BoxItem, { kind: K }>

const DIGITS = 9
const ASK: Record<TaxIdKind, string> = { ssn: 'What is your Social Security number?', ein: 'What is the business’s EIN?' }
const HELP: Record<TaxIdKind, string> = {
  ssn: 'Your Social Security number is 9 numbers. It is on your Social Security card.',
  ein: 'The EIN is the business’s tax ID number. It is 9 numbers, on the letter the tax office sent the business.',
}
const PICK: Record<TaxIdKind, string> = { ssn: 'Social Security number', ein: 'EIN (business tax ID)' }

/** [Use today · 12/12/2026] / [Type a date]; typing shows an answer box with Save. */
function DateAnswer({ item }: { item: Of<'date'> }) {
  const { boxes } = useFlow()
  const [typing, setTyping] = useState<string | null>(null)
  if (typing !== null) {
    return <Draft label={item.label} value={typing} onDraft={setTyping} onSave={text => boxes.typeDate(item, text)} onBack={() => setTyping(null)} />
  }
  return (
    <div className="ph-question__actions">
      <Button tone="primary" icon="calendar" onClick={() => boxes.today(item)}>Use today · {todayText(new Date())}</Button>
      <Button tone="quiet" onClick={() => setTyping('')}>Type a date</Button>
    </div>
  )
}

/** What she has typed for a private number, and whether to keep it in You. */
interface Typed { value: string; keep: boolean }

/** The 9 digits she typed, or null while there are fewer. */
const digitsOf = (value: string) => { const d = value.replace(/\D/g, ''); return d.length === DIGITS ? d : null }

/** A private number: dots while typed (Show/Hide), kept in You unless she unticks it. Save waits for all 9 digits. */
function SecretEntry({ title, typed, onType, onSave }: {
  title: string; typed: Typed; onType: (t: Typed) => void; onSave: (digits: string, keep: boolean) => void
}) {
  const { value, keep } = typed
  const [shown, setShown] = useState(false)
  const digits = digitsOf(value)
  const ready = digits !== null
  const submit = (e: FormEvent) => { e.preventDefault(); if (digits) onSave(digits, keep) }
  return (
    <form className="ph-ask-draft" onSubmit={submit}>
      <div className="ph-secret">
        <input className="ph-input" type={shown ? 'text' : 'password'} inputMode="numeric" autoComplete="off" spellCheck={false}
          data-1p-ignore aria-label={title} value={value} onChange={e => onType({ value: e.target.value, keep })} />
        <Button tone="quiet" aria-pressed={shown} onClick={() => setShown(!shown)}>{shown ? 'Hide' : 'Show'}</Button>
      </div>
      <label className="ph-ask-keep"><input type="checkbox" checked={keep} onChange={e => onType({ value, keep: e.target.checked })} />
        Keep it in You for next time</label>
      <p className="ph-fine"><Icon name="lock" /> Kept only on this device. Never sent anywhere.</p>
      <div className="ph-question__actions"><Button type="submit" tone="primary" disabled={!ready}>Save</Button></div>
    </form>
  )
}

/**
 * "Which number goes on this form?" when it takes an SSN or an EIN; then that number, unless You has it.
 * "That's all for now" keeps a whole number she typed (in You when ticked) before the questions stop.
 */
function NumberCard({ item }: { item: Of<'secret'> }) {
  const { boxes, questions, stop } = useFlow()
  const [typed, setTyped] = useState<Typed>({ value: '', keep: true })
  const kind = item.kinds.length === 1 ? item.kinds[0] : null
  const leave = (later: boolean) => boxes.leave(item, later)
  const close = () => questions.close()
  if (!kind) {
    // Not in You: the card moves to that number's boxes and asks for it there.
    const pick = (k: TaxIdKind) => { if (!boxes.pickNumber(item, k)) questions.open(item.groups[k]![0]) }
    return (
      <QuestionCard title="Which number goes on this form?" body="People use their Social Security number. Businesses use their EIN."
        required onLeave={pick => leave(pick === LATER)} onStop={stop} onClose={close}>
        <Choices choices={item.kinds.map(k => PICK[k])} onChoose={c => pick(item.kinds.find(k => PICK[k] === c)!)} />
      </QuestionCard>
    )
  }
  const save = (digits: string, keep: boolean) => boxes.saveNumber(item, kind, digits, keep)
  const stopHere = () => { const digits = digitsOf(typed.value); if (digits) save(digits, typed.keep); stop() }
  return (
    <QuestionCard title={ASK[kind]} help={HELP[kind]} required onLeave={pick => leave(pick === LATER)} onStop={stopHere} onClose={close}>
      <SecretEntry title={ASK[kind]} typed={typed} onType={setTyped} onSave={save} />
    </QuestionCard>
  )
}

/** A question from a box on the paper: today's date, a signature, or a private number asked only on this device. */
export function BoxQuestion({ item }: { item: BoxItem }) {
  const { boxes, questions, stop } = useFlow()
  const close = () => questions.close()
  const later = () => boxes.leave(item, true)
  if (item.kind === 'secret') return <NumberCard item={item} />
  if (item.kind === 'date') {
    return <QuestionCard title="What date goes here?" part={item.label} simple onLeave={later} onStop={stop} onClose={close}><DateAnswer item={item} /></QuestionCard>
  }
  return (
    <QuestionCard title="Sign the form" body={`Your signature goes on the line “${plainLabel(item.label)}”.`} simple onLeave={later} onStop={stop} onClose={close}>
      <div className="ph-question__actions"><Button tone="primary" icon="pen" onClick={() => boxes.sign(item)}>Sign</Button></div>
    </QuestionCard>
  )
}
