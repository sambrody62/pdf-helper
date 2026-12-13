import { useRef, useState, type FocusEvent } from 'react'
import { useDoc } from '../../shared/DocContext'
import { hasValue } from '../../shared/docReducer'
import type { FieldStatus } from '../../shared/fieldStatus'
import { useFormFields, useFormValues } from '../../shared/useFormFields'
import type { FormField, PageRef } from '../../shared/types'
import { FieldInput, type BoxState } from './FieldInput'
import { FieldNote } from './FieldNote'
import { noteKind, type NoteKind } from './noteKind'
import { dateOffers } from './dateBox'
import { marginTops } from './marginTop'
import { UseTodayPill } from './UseTodayPill'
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

/** The box (or the tag button) that has focus, by field name; null when focus leaves the layer. */
function useFocusedName() {
  const [focused, setFocused] = useState<string | null>(null)
  const onFocus = (e: FocusEvent<HTMLElement>) => setFocused(e.target.dataset.field ?? e.target.dataset.for ?? null)
  const onBlur = (e: FocusEvent<HTMLElement>) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(null) }
  return { focused, onFocus, onBlur }
}

/** Each named box's tag, with its top in the margin so tags on nearby rows never overlap. */
function tagsFor(mine: FormField[], kindOf: (f: FormField) => NoteKind, height: number) {
  const firsts = mine.filter((f, i) => mine.findIndex(g => g.name === f.name) === i)
  const noted = firsts.flatMap(f => { const kind = kindOf(f); return kind ? [{ f, kind }] : [] })
  const tops = marginTops(noted.map(({ f }) => (f.box.y + f.box.h / 2) * height))
  return new Map(noted.map(({ f, kind }, i) => [f, { kind, top: tops[i] }]))
}

/**
 * The PDF's real form boxes on one page, as inputs she can fill, each showing its state; the tag beside
 * a box (its source, a suggestion to check, or "Later"); and "Use today" under empty date boxes.
 */
export function FormFieldLayer({ page, size }: Props) {
  const { state, dispatch } = useDoc()
  const fields = useFormFields()
  const saved = useFormValues()
  const layer = useRef<HTMLDivElement>(null)
  const { focused, onFocus, onBlur } = useFocusedName()
  const doc = state.doc
  const mine = fields && doc ? fields.filter(f => f.source === page.source) : []
  const later = (f: FormField) => !!doc?.laterFields.includes(f.name)
  const tags = tagsFor(mine, f => noteKind(doc?.status[f.name], later(f), focused === f.name), size.height)
  if (!doc || mine.length === 0) return null
  const { fields: values, status } = doc
  const valueOf = (f: FormField) => (f.name in values ? values[f.name] : saved?.[f.name])
  const pending = (f: FormField) => status[f.name]
  const shown = (f: FormField) => { const s = pending(f); return s?.kind === 'review' ? s.value : valueOf(f) }
  const boxOf = (f: FormField) => layer.current?.querySelector<HTMLElement>(`[data-field="${f.name.replace(/["\\]/g, '\\$&')}"]`)
  const changeIt = (f: FormField) => { const el = boxOf(f); el?.focus(); if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) el.select() }
  return (
    <div className="fill-field-layer" ref={layer} onFocus={onFocus} onBlur={onBlur}>
      {mine.map((f, i) => {
        const tag = tags.get(f)
        return [
          <FieldInput key={`${f.name}-${i}`} field={f} size={size} value={shown(f)} state={boxState(pending(f), later(f), answered(f, valueOf(f)))}
            onChange={value => dispatch({ type: 'setField', name: f.name, value })}
            onAccept={() => dispatch({ type: 'accept', name: f.name })} />,
          tag && <FieldNote key={`note-${f.name}`} kind={tag.kind} field={f} size={size} top={tag.top} status={pending(f)}
            focused={focused === f.name} onAccept={() => dispatch({ type: 'accept', name: f.name })}
            onChangeIt={() => changeIt(f)} onShowBox={() => boxOf(f)?.focus()} />,
        ]
      })}
      {dateOffers(mine, f => !shown(f)).map(({ field, fill }) => (
        <UseTodayPill key={`today-${field.name}`} field={field} size={size}
          onUse={date => dispatch({ type: 'setFields', values: fill(date) })} />
      ))}
    </div>
  )
}
