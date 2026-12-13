import { Fragment } from 'react'
import { useDoc } from '../../shared/DocContext'
import { useFormFields, useFormValues } from '../../shared/useFormFields'
import type { PageRef } from '../../shared/types'
import { FieldInput } from './FieldInput'
import { isDateBox } from './dateBox'
import { UseTodayPill } from './UseTodayPill'
import './fill.css'

interface Props {
  page: PageRef
  size: { width: number; height: number }
}

/** The PDF's real form boxes on one page, as inputs she can fill. */
export function FormFieldLayer({ page, size }: Props) {
  const { state, dispatch } = useDoc()
  const fields = useFormFields()
  const saved = useFormValues()
  if (!fields || !state.doc) return null
  const { fields: values, laterFields } = state.doc
  const mine = fields.filter(f => f.source === page.source)
  if (mine.length === 0) return null
  return (
    <div className="fill-field-layer">
      {mine.map((f, i) => {
        const value = f.name in values ? values[f.name] : saved?.[f.name]
        const set = (v: string | boolean) => dispatch({ type: 'setField', name: f.name, value: v })
        return (
          <Fragment key={`${f.name}-${i}`}>
            <FieldInput field={f} size={size} value={value} onChange={set} later={laterFields.includes(f.name)} />
            {!value && isDateBox(f) && <UseTodayPill field={f} size={size} onUse={set} />}
          </Fragment>
        )
      })}
    </div>
  )
}
