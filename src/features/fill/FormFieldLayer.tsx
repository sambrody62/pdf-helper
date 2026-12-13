import { useDoc } from '../../shared/DocContext'
import { useFormFields, useFormValues } from '../../shared/useFormFields'
import type { FormField, PageRef } from '../../shared/types'
import { FieldInput } from './FieldInput'
import { dateOffers } from './dateBox'
import { UseTodayPill } from './UseTodayPill'
import './fill.css'

interface Props {
  page: PageRef
  size: { width: number; height: number }
}

/** The PDF's real form boxes on one page, as inputs she can fill, with "Use today" under empty date boxes. */
export function FormFieldLayer({ page, size }: Props) {
  const { state, dispatch } = useDoc()
  const fields = useFormFields()
  const saved = useFormValues()
  if (!fields || !state.doc) return null
  const { fields: values, laterFields } = state.doc
  const mine = fields.filter(f => f.source === page.source)
  if (mine.length === 0) return null
  const valueOf = (f: FormField) => (f.name in values ? values[f.name] : saved?.[f.name])
  return (
    <div className="fill-field-layer">
      {mine.map((f, i) => (
        <FieldInput
          key={`${f.name}-${i}`}
          field={f}
          size={size}
          value={valueOf(f)}
          onChange={value => dispatch({ type: 'setField', name: f.name, value })}
          later={laterFields.includes(f.name)}
        />
      ))}
      {dateOffers(mine, f => !valueOf(f)).map(({ field, fill }) => (
        <UseTodayPill key={`today-${field.name}`} field={field} size={size}
          onUse={date => dispatch({ type: 'setFields', values: fill(date) })} />
      ))}
    </div>
  )
}
