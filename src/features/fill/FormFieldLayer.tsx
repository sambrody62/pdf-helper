import { useState, type FocusEvent } from 'react'
import { useDoc } from '../../shared/DocContext'
import { hasValue } from '../../shared/docReducer'
import type { FieldStatus } from '../../shared/fieldStatus'
import { useQuestions } from '../../shared/questions/QuestionContext'
import { useFormFields, useFormValues } from '../../shared/useFormFields'
import type { FormField, PageRef } from '../../shared/types'
import { FieldInput, type BoxState } from './FieldInput'
import { FieldNote } from './FieldNote'
import { noteKind } from './noteKind'
import { dateOffers } from '../../shared/dateBox'
import { tagsFor } from './tags'
import { UseTodayPill } from './UseTodayPill'
import { LineChooser } from './LineChooser'
import './fill.css'

interface Props {
  page: PageRef
  size: { width: number; height: number }
}

/** A tick box counts as filled only when something is ticked; other boxes when they have words. */
function answered(f: FormField, value: string | boolean | undefined): boolean {
  if (f.type !== 'checkbox' && f.type !== 'radio') return hasValue(value)
  return value === true || (typeof value === 'string' && hasValue(value) && value !== 'Off')
}

const boxState = (status: FieldStatus | undefined, later: boolean, filled: boolean): BoxState =>
  status?.kind === 'review' ? 'review' : later ? 'later' : filled ? 'filled' : 'empty'

/** The box that has focus, by field name; null when focus leaves the layer. A box with a suggestion opens its check. */
function useFocusedName(isReview: (name: string) => boolean) {
  const { open } = useQuestions()
  const [focused, setFocused] = useState<string | null>(null)
  const onFocus = (e: FocusEvent<HTMLElement>) => {
    const name = e.target.dataset.field ?? null
    setFocused(name)
    if (name && isReview(name)) open(name)
  }
  const onBlur = (e: FocusEvent<HTMLElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(null)
  }
  return { focused, onFocus, onBlur }
}

/**
 * The PDF's real form boxes on one page, as inputs she can fill, each showing its state; the tag beside
 * a box (its source, a suggestion to check, or "Later"); and "Use today" under empty date boxes.
 */
export function FormFieldLayer({ page, size }: Props) {
  const { state, dispatch } = useDoc()
  const fields = useFormFields()
  const saved = useFormValues()
  const doc = state.doc
  const { active, open } = useQuestions()
  const { focused, onFocus, onBlur } = useFocusedName(name => doc?.status[name]?.kind === 'review')
  // The photo line she chose "Type" on; its chooser stays away until she leaves it.
  const [typing, setTyping] = useState<string | null>(null)
  const mine = fields && doc ? fields.filter(f => f.source === page.source) : []
  const later = (f: FormField) => !!doc?.laterFields.includes(f.name)
  // The box being asked about has the card beside it instead of a pill.
  const kindOf = (f: FormField) => (f.name === active ? null : noteKind(doc?.status[f.name], later(f), focused === f.name))
  const tags = tagsFor(mine, kindOf, f => doc?.status[f.name], size, focused)
  if (!doc || mine.length === 0) return null
  const { fields: values, status } = doc
  const valueOf = (f: FormField) => (f.name in values ? values[f.name] : saved?.[f.name])
  const pending = (f: FormField) => status[f.name]
  const shown = (f: FormField) => { const s = pending(f); return s?.kind === 'review' ? s.value : valueOf(f) }
  // A radio group's first button stands for the group.
  const first = (f: FormField) => mine.find(m => m.name === f.name) === f
  // Only a photo line nobody read gets the chooser: a read one is typed in (or signed, or dated) like a printed form's.
  const choosing = mine.find(f => f.photo && !f.read && f.type === 'text' && f.name === focused && f.name !== typing && f.name !== active && !answered(f, shown(f)))
  return (
    <div className="fill-field-layer" onFocus={onFocus} onBlur={e => { onBlur(e); if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setTyping(null) }}>
      {mine.map((f, i) => {
        const tag = tags.get(f)
        return [
          <FieldInput key={`${f.name}-${i}`} field={f} size={size} value={shown(f)} state={boxState(pending(f), later(f), answered(f, valueOf(f)))}
            asked={f.name === active && first(f)}
            onChange={value => dispatch({ type: 'setField', name: f.name, value })}
            onAccept={() => dispatch({ type: 'accept', name: f.name })} covers={typeof saved?.[f.name] === 'string' && hasValue(saved[f.name])} />,
          tag && <FieldNote key={`note-${f.name}`} kind={tag.kind} field={f} size={size} top={tag.top} under={tag.under}
            status={pending(f)} active={focused === f.name} onAsk={() => open(f.name)} />,
        ]
      })}
      {choosing && (
        <LineChooser key={`line-${choosing.name}`} field={choosing} size={size} onType={() => setTyping(choosing.name)}
          onDate={date => dispatch({ type: 'setField', name: choosing.name, value: date })} />
      )}
      {dateOffers(mine, f => !shown(f)).map(({ field, fill }) => (
        <UseTodayPill key={`today-${field.name}`} field={field} size={size}
          onUse={date => dispatch({ type: 'setFields', values: fill(date) })} />
      ))}
    </div>
  )
}
