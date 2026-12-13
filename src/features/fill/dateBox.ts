import { readLabel } from '../../shared/detailKinds'
import type { FormField } from '../../shared/types'

/** A text box that asks for today's date ("Date", "Date signed"). */
export const isDateBox = (field: FormField) => field.type === 'text' && readLabel(field.label).kind === 'today'
