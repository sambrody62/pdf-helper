import { todayText } from '../../shared/dateTool'
import { readLabel } from '../../shared/detailKinds'
import { Icon } from '../../shared/pdf-ui'
import type { FormField } from '../../shared/types'

interface Props {
  field: FormField
  size: { width: number; height: number }
  onUse: (date: string) => void
}

/** A text box that asks for today's date ("Date", "Date signed"). */
export const isDateBox = (field: FormField) => field.type === 'text' && readLabel(field.label).kind === 'today'

/** "Use today · MM/DD/YYYY" just under an empty date box. On a phone it reads "Use today". */
export function UseTodayPill({ field, size, onUse }: Props) {
  const date = todayText(new Date())
  const { x, y, w, h } = field.box
  const end = x > 0.5
  return (
    <button type="button" className={`fill-today${end ? ' is-end' : ''}`} aria-label={`Use today, ${date}`}
      style={{ left: `${(end ? x + w : x) * size.width}px`, top: `${(y + h) * size.height}px` }}
      onMouseDown={e => e.preventDefault()} onClick={() => onUse(date)}>
      <Icon name="calendar" />Use today<span className="fill-today-date"> · {date}</span>
    </button>
  )
}
